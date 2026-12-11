import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';

type NodeState = 'locked' | 'available' | 'in_progress' | 'completed';
type ContestStatus =
  | 'draft'
  | 'upcoming'
  | 'live'
  | 'completed'
  | 'cancelled';

interface AptitudeNodeRow {
  id: string;
  unit_id: string;
  node_number: number;
  title: string;
  concept: string | null;
  sort_order: number;
}

export interface CompletionRow {
  node_id: string;
  completed_at: string;
  xp_earned: number;
  bonus_xp: number;
  is_perfect: boolean;
  streak_days: number;
}

interface ProgressRow {
  node_id: string;
  question_id: string;
  is_correct: boolean;
  ever_failed: boolean;
  answer_given: string | null;
  attempts: number;
  xp_earned: number;
}

export interface DecoratedNode extends AptitudeNodeRow {
  state: NodeState;
  xp_earned: number;
  bonus_xp: number;
  is_perfect: boolean;
  completed_at: string | null;
}

/**
 * AptitudeService — Aptitude Arena.
 *
 * The former `aptitude_submit_answer` / `aptitude_complete_node` /
 * `aptitude_unit_leaderboard` RPCs do not exist in the target DB, so
 * their logic is reimplemented here as SQL transactions (submit /
 * complete) and a ranked query (leaderboard). Aptitude points live in
 * `prep.aptitude_user_stats` and never touch `prep.student_stats`,
 * exactly as in the original.
 */
@Injectable()
export class AptitudeService {
  private readonly logger = new Logger(AptitudeService.name);

  constructor(private readonly db: DatabaseService) {}

  private fail(_error: unknown, fallback: string): never {
    throw new BadRequestException(fallback);
  }

  private async many(sql: string, params: unknown[] = []) {
    return this.db.query<any>(sql, params).then((r) => r.rows);
  }

  private async one(sql: string, params: unknown[] = []) {
    const row = await this.db.maybeOne<any>(sql, params);
    if (!row) throw new BadRequestException('Not found');
    return row;
  }

  private async updateReturning(
    table: string,
    id: string,
    patch: Record<string, any>,
  ) {
    const cols = Object.keys(patch).filter((c) => patch[c] !== undefined);
    if (!cols.length) {
      return this.db.maybeOne<any>(
        `select * from prep.${table} where id = $1::uuid limit 1`,
        [id],
      );
    }
    const sets = cols.map((c, i) => {
      const v = patch[c];
      const isJson =
        c === 'visual_config' ||
        c === 'options' ||
        c === 'accepted_answers';
      return isJson
        ? `${c} = $${i + 2}::jsonb`
        : `${c} = $${i + 2}`;
    });
    const vals = cols.map((c) => {
      const v = patch[c];
      return v !== null && typeof v === 'object' ? JSON.stringify(v) : v;
    });
    return this.db.maybeOne<any>(
      `update prep.${table} set ${sets.join(', ')} where id = $1::uuid returning *`,
      [id, ...vals],
    );
  }

  private normalizeAnswer(value: string) {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  // ─── Units ────────────────────────────────────────────────────────────────

  async getUnits() {
    const units = await this.fetchActiveUnits();
    const nodes = await this.fetchAllNodes();
    const counts = this.countNodesByUnit(nodes);

    return {
      units: units.map((unit: any) => ({
        ...unit,
        total_nodes: counts.get(unit.id) ?? 0,
      })),
    };
  }

  async getOverview(userId: string) {
    const [units, nodes, completions, progress, stats] = await Promise.all([
      this.fetchActiveUnits(),
      this.fetchAllNodes(),
      this.fetchCompletions(userId),
      this.fetchProgressRows(userId),
      this.fetchStats(userId),
    ]);

    const nodesByUnit = this.groupNodesByUnit(nodes as AptitudeNodeRow[]);
    const completionMap = this.toCompletionMap(completions);
    const progressNodeSet = new Set(progress.map((row) => row.node_id));

    return {
      stats,
      units: units.map((unit: any) => {
        const unitNodes = nodesByUnit.get(unit.id) ?? [];
        const decorated = this.decorateNodes(
          unitNodes,
          completionMap,
          progressNodeSet,
        );
        const progressSummary = this.summarizeUnit(unit.id, decorated);

        return {
          ...unit,
          total_nodes: unitNodes.length,
          nodes_completed: progressSummary.nodes_completed,
          progress_pct: progressSummary.progress_pct,
          xp_earned: progressSummary.total_xp,
          is_completed:
            unitNodes.length > 0 &&
            progressSummary.nodes_completed === unitNodes.length,
        };
      }),
    };
  }

  // ─── Unit detail ──────────────────────────────────────────────────────────

  async getUnitDetail(unitId: string, userId: string) {
    const unit = await this.fetchUnitOrFail(unitId);

    const [nodes, completions, progress, counts, stats] = await Promise.all([
      this.fetchUnitNodes(unitId),
      this.fetchCompletions(userId),
      this.fetchProgressRows(userId),
      this.fetchContentCounts(unitId),
      this.fetchStats(userId),
    ]);

    const unitNodeIds = new Set(nodes.map((node) => node.id));
    const unitCompletions = completions.filter((row) =>
      unitNodeIds.has(row.node_id),
    );
    const completionMap = this.toCompletionMap(unitCompletions);
    const progressNodeSet = new Set(
      progress
        .filter((row) => unitNodeIds.has(row.node_id))
        .map((row) => row.node_id),
    );

    const decorated = this.decorateNodes(
      nodes,
      completionMap,
      progressNodeSet,
    ).map((node) => ({
      ...node,
      total_cards: counts.cards.get(node.id) ?? 0,
      total_questions: counts.questions.get(node.id) ?? 0,
    }));

    return {
      unit,
      nodes: decorated,
      progress: this.summarizeUnit(unitId, decorated),
      stats,
    };
  }

  // ─── Node detail ──────────────────────────────────────────────────────────

  async getNodeDetail(nodeId: string, userId: string) {
    const node = await this.fetchNodeOrFail(nodeId);
    const unit = await this.fetchUnitOrFail(node.unit_id);

    const [unitNodes, completions, progress, cards, questions] =
      await Promise.all([
        this.fetchUnitNodes(node.unit_id),
        this.fetchCompletions(userId),
        this.fetchProgressRows(userId),
        this.fetchCards(nodeId),
        this.fetchQuestions(nodeId),
      ]);

    const unitNodeIds = new Set(unitNodes.map((item) => item.id));
    const unitCompletions = completions.filter((row) =>
      unitNodeIds.has(row.node_id),
    );
    const completionMap = this.toCompletionMap(unitCompletions);
    const progressNodeSet = new Set(
      progress
        .filter((row) => unitNodeIds.has(row.node_id))
        .map((row) => row.node_id),
    );

    const decorated = this.decorateNodes(
      unitNodes,
      completionMap,
      progressNodeSet,
    );
    const currentNode = decorated.find((item) => item.id === nodeId);

    if (!currentNode || currentNode.state === 'locked') {
      throw new ForbiddenException(
        'Complete the previous node to unlock this one.',
      );
    }

    const completion = completionMap.get(nodeId) ?? null;
    const progressByQuestion = new Map(
      progress
        .filter((row) => row.node_id === nodeId)
        .map((row) => [row.question_id, row]),
    );

    const decoratedQuestions = questions.map((question: any) => {
      const row = progressByQuestion.get(question.id);
      const canReveal =
        !!completion || !!row?.is_correct || (row?.attempts ?? 0) >= 2;

      return {
        ...question,
        my_progress: {
          attempts: row?.attempts ?? 0,
          is_correct: row?.is_correct ?? false,
          ever_failed: row?.ever_failed ?? false,
          answer_given: row?.answer_given ?? null,
          xp_earned: row?.xp_earned ?? 0,
        },
        correct_answer: canReveal ? question.correct_answer : null,
      };
    });

    const index = decorated.findIndex((item) => item.id === nodeId);
    const next = index >= 0 ? decorated[index + 1] : undefined;
    const previous = index > 0 ? decorated[index - 1] : undefined;

    return {
      node: {
        id: node.id,
        unit_id: node.unit_id,
        node_number: node.node_number,
        title: node.title,
        concept: node.concept,
        state: currentNode.state,
        is_completed: !!completion,
      },
      unit: {
        id: unit.id,
        slug: unit.slug,
        title: unit.title,
        emoji: unit.emoji,
        accent_color: unit.accent_color,
      },
      cards,
      questions: decoratedQuestions,
      completion,
      progress: this.summarizeUnit(node.unit_id, decorated),
      next_node_id: next?.id ?? null,
      previous_node_id: previous?.id ?? null,
      stats: await this.fetchStats(userId),
    };
  }

  // ─── Submit answer (former RPC aptitude_submit_answer) ───────────────────

  async submitAnswer(
    userId: string,
    nodeId: string,
    questionId: string,
    answer: string,
  ) {
    const node = await this.fetchNodeOrFail(nodeId);
    await this.assertNodeUnlocked(userId, node);
    try {
      return await this.submitAnswerTx(userId, nodeId, questionId, answer);
    } catch (e: any) {
      if (e instanceof ForbiddenException || e instanceof NotFoundException) throw e;
      throw new BadRequestException(e?.message ?? 'Unable to submit the answer.');
    }
  }

  private async submitAnswerTx(
    userId: string,
    nodeId: string,
    questionId: string,
    answer: string,
  ) {
    return this.db.transaction(async (client) => {
      const qRes = await client.query(
        `select q.id, q.node_id, q.correct_answer, q.accepted_answers,
                q.hint, q.difficulty_level, n.unit_id
           from prep.aptitude_questions q
           join prep.aptitude_nodes n on n.id = q.node_id
          where q.id = $1::uuid and q.node_id = $2::uuid
            and q.is_active = true and n.is_active = true`,
        [questionId, nodeId],
      );
      const question = qRes.rows[0];
      if (!question) {
        throw new BadRequestException(
          `Question ${questionId} does not belong to node ${nodeId}`,
        );
      }

      const normalized = this.normalizeAnswer(answer);
      const accepted: string[] = Array.isArray(question.accepted_answers)
        ? question.accepted_answers
        : [];
      const correct =
        this.normalizeAnswer(question.correct_answer) === normalized ||
        accepted.some((a) => this.normalizeAnswer(a) === normalized);

      await client.query(
        `insert into prep.aptitude_user_progress (user_id, unit_id, node_id, question_id, attempts)
         values ($1::uuid,$2::uuid,$3::uuid,$4::uuid,0)
         on conflict (user_id, question_id) do nothing`,
        [userId, question.unit_id, nodeId, questionId],
      );

      const pRes = await client.query(
        `select * from prep.aptitude_user_progress
          where user_id = $1::uuid and question_id = $2::uuid for update`,
        [userId, questionId],
      );
      const prog = pRes.rows[0];
      const attempts = (prog.attempts ?? 0) + 1;
      let xp = 0;

      if (correct) {
        if (!prog.is_correct) {
          xp = Math.max(1, question.difficulty_level ?? 1) * 10;
        }
        await client.query(
          `update prep.aptitude_user_progress
              set is_correct = true,
                  answer_given = $2,
                  attempts = $3,
                  xp_earned = case when coalesce(is_correct,false) then xp_earned else $4 end,
                  completed_at = coalesce(completed_at, now()),
                  updated_at = now()
            where id = $1::uuid`,
          [prog.id, answer, attempts, xp],
        );
      } else {
        await client.query(
          `update prep.aptitude_user_progress
              set ever_failed = true,
                  answer_given = $2,
                  attempts = $3,
                  updated_at = now()
            where id = $1::uuid`,
          [prog.id, answer, attempts],
        );
      }

      const reveal = correct || attempts >= 2;
      return {
        is_correct: correct,
        correct_answer: reveal ? question.correct_answer : null,
        hint: question.hint,
        xp_earned: xp,
        attempts,
        can_retry: !correct,
        ever_failed: !correct || !!prog.ever_failed,
      };
    });
  }

  // ─── Complete node (former RPC aptitude_complete_node) ───────────────────

  async completeNode(
    userId: string,
    institutionId: string | null,
    nodeId: string,
    tzOffsetMinutes = 0,
  ) {
    const node = await this.fetchNodeOrFail(nodeId);
    await this.assertNodeUnlocked(userId, node);

    let data: any;
    try {
      data = await this.completeNodeTx(
        userId,
        institutionId,
        nodeId,
        tzOffsetMinutes,
      );
    } catch (e: any) {
      if (e instanceof ForbiddenException) throw e;
      throw new BadRequestException(e?.message ?? 'Unable to complete the node.');
    }

    if (!data?.success) {
      throw new BadRequestException(
        `Answer all ${data?.total_questions ?? 0} questions correctly before completing this node.`,
      );
    }
    return data;
  }

  private unitProgressJson(
    nodesTotal: number,
    nodesDone: number,
    xp: number,
    unitId: string,
  ) {
    return {
      unit_id: unitId,
      nodes_completed: nodesDone,
      total_nodes: nodesTotal,
      progress_pct:
        nodesTotal > 0 ? Math.round((nodesDone / nodesTotal) * 100) : 0,
      total_xp: xp,
      is_completed: nodesTotal > 0 && nodesDone === nodesTotal,
    };
  }

  private async completeNodeTx(
    userId: string,
    institutionId: string | null,
    nodeId: string,
    tzOffsetMinutes = 0,
  ) {
    return this.db.transaction(async (client) => {
      const nodeRes = await client.query(
        `select n.id, n.unit_id, n.title, n.sort_order, u.title as unit_title
           from prep.aptitude_nodes n
           join prep.aptitude_units u on u.id = n.unit_id
          where n.id = $1::uuid and n.is_active = true`,
        [nodeId],
      );
      const node = nodeRes.rows[0];
      if (!node) throw new BadRequestException(`Aptitude node ${nodeId} not found`);

      // Already completed: return stored result without awarding again.
      const compRes = await client.query(
        `select * from prep.aptitude_node_completion
          where user_id = $1::uuid and node_id = $2::uuid`,
        [userId, nodeId],
      );
      if (compRes.rows[0]) {
        const completion = compRes.rows[0];
        const statsRes = await client.query(
          `select * from prep.aptitude_user_stats where user_id = $1::uuid`,
          [userId],
        );
        const stats = statsRes.rows[0];
        const totals = await client.query(
          `select count(*)::int as total,
                  count(*) filter (where c.user_id = $2::uuid)::int as done,
                  coalesce(sum(c.xp_earned) filter (where c.user_id = $2::uuid),0)::int as xp
             from prep.aptitude_nodes n
             left join prep.aptitude_node_completion c on c.node_id = n.id
            where n.unit_id = $1::uuid and n.is_active = true`,
          [node.unit_id, userId],
        );
        const t = totals.rows[0];
        const nextRes = await client.query(
          `select id from prep.aptitude_nodes
            where unit_id = $1::uuid and is_active = true
              and (sort_order, node_number) > (select sort_order, node_number from prep.aptitude_nodes where id = $2::uuid)
            order by sort_order asc, node_number asc limit 1`,
          [node.unit_id, nodeId],
        );
        return {
          success: true,
          already_completed: true,
          xp_earned: completion.xp_earned,
          base_xp: Math.max(0, completion.xp_earned - completion.bonus_xp),
          bonus_xp: completion.bonus_xp,
          streak_multiplier: 1,
          total_xp: stats?.total_xp ?? 0,
          streak_days: completion.streak_days,
          is_perfect: completion.is_perfect,
          next_node_id: nextRes.rows[0]?.id ?? null,
          unit_progress: this.unitProgressJson(
            t.total,
            t.done,
            t.xp,
            node.unit_id,
          ),
        };
      }

      const totalRes = await client.query(
        `select count(*)::int as cnt from prep.aptitude_questions
          where node_id = $1::uuid and is_active = true`,
        [nodeId],
      );
      const totalQ = totalRes.rows[0].cnt;
      if (totalQ === 0) {
        throw new BadRequestException(`Node ${nodeId} has no active questions`);
      }
      const correctRes = await client.query(
        `select count(*)::int as cnt, coalesce(sum(xp_earned),0)::int as xp,
                bool_or(ever_failed) as any_failed
           from prep.aptitude_user_progress
          where user_id = $1::uuid and node_id = $2::uuid and is_correct = true`,
        [userId, nodeId],
      );
      const correctQ = correctRes.rows[0].cnt;
      if (correctQ < totalQ) {
        return {
          success: false,
          error: 'not_all_correct',
          total_questions: totalQ,
          correct_questions: correctQ,
        };
      }
      const baseXp = correctRes.rows[0].xp ?? 0;
      const failedRes = await client.query(
        `select exists(select 1 from prep.aptitude_user_progress
          where user_id = $1::uuid and node_id = $2::uuid and ever_failed = true) as failed`,
        [userId, nodeId],
      );
      const isPerfect = !failedRes.rows[0].failed;
      const bonusXp = isPerfect ? 20 : 0;

      let institution: string | null = institutionId ?? null;
      if (!institution) {
        const m = await client.query(
          `select institution_id from core.institution_memberships
            where account_id = $1::uuid and status = 'active'
            order by created_at asc limit 1`,
          [userId],
        );
        institution = m.rows[0]?.institution_id ?? null;
      }

      await client.query(
        `insert into prep.aptitude_user_stats (user_id, institution_id)
         values ($1::uuid,$2::uuid)
         on conflict (user_id) do nothing`,
        [userId, institution],
      );
      const statsRes = await client.query(
        `select * from prep.aptitude_user_stats where user_id = $1::uuid for update`,
        [userId],
      );
      const stats = statsRes.rows[0];

      const today = new Date(Date.now() + (tzOffsetMinutes ?? 0) * 60000)
        .toISOString()
        .slice(0, 10);
      const yesterday = new Date(Date.now() + (tzOffsetMinutes ?? 0) * 60000 - 86400000)
        .toISOString()
        .slice(0, 10);
      const lastDate = stats.last_activity_date
        ? String(stats.last_activity_date).slice(0, 10)
        : null;
      let streak: number;
      if (!lastDate) streak = 1;
      else if (lastDate === today) streak = stats.current_streak ?? 0;
      else if (lastDate === yesterday) streak = (stats.current_streak ?? 0) + 1;
      else streak = 1;
      const longest = Math.max(stats.longest_streak ?? 0, streak);
      const multiplier = streak >= 3 ? 1.5 : 1;
      const totalXpAward = Math.round((baseXp + bonusXp) * multiplier);

      await client.query(
        `insert into prep.aptitude_node_completion
           (user_id, node_id, completed_at, xp_earned, bonus_xp, is_perfect, streak_days)
         values ($1::uuid,$2::uuid,now(),$3,$4,$5,$6)`,
        [userId, nodeId, totalXpAward, bonusXp, isPerfect, streak],
      );
      await client.query(
        `update prep.aptitude_user_stats
            set institution_id = coalesce(institution_id, $2::uuid),
                total_xp = total_xp + $3,
                nodes_completed = nodes_completed + 1,
                current_streak = $4,
                longest_streak = $5,
                last_activity_date = $6::date,
                updated_at = now()
          where user_id = $1::uuid`,
        [userId, institution, totalXpAward, streak, longest, today],
      );

      const totals = await client.query(
        `select count(*)::int as total,
                count(*) filter (where c.user_id = $2::uuid)::int as done,
                coalesce(sum(c.xp_earned) filter (where c.user_id = $2::uuid),0)::int as xp
           from prep.aptitude_nodes n
           left join prep.aptitude_node_completion c on c.node_id = n.id
          where n.unit_id = $1::uuid and n.is_active = true`,
        [node.unit_id, userId],
      );
      const t = totals.rows[0];
      const nextRes = await client.query(
        `select id from prep.aptitude_nodes
          where unit_id = $1::uuid and is_active = true
            and (sort_order, node_number) > (select sort_order, node_number from prep.aptitude_nodes where id = $2::uuid)
          order by sort_order asc, node_number asc limit 1`,
        [node.unit_id, nodeId],
      );

      return {
        success: true,
        already_completed: false,
        xp_earned: totalXpAward,
        base_xp: baseXp,
        bonus_xp: bonusXp,
        streak_multiplier: multiplier,
        total_xp: (stats.total_xp ?? 0) + totalXpAward,
        streak_days: streak,
        is_perfect: isPerfect,
        next_node_id: nextRes.rows[0]?.id ?? null,
        unit_progress: this.unitProgressJson(
          t.total,
          t.done,
          t.xp,
          node.unit_id,
        ),
      };
    });
  }

  // ─── Unit progress ────────────────────────────────────────────────────────

  async getProgress(unitId: string, userId: string) {
    const unit = await this.fetchUnitOrFail(unitId);

    const [nodes, completions, progress] = await Promise.all([
      this.fetchUnitNodes(unitId),
      this.fetchCompletions(userId),
      this.fetchProgressRows(userId),
    ]);

    const unitNodeIds = new Set(nodes.map((node) => node.id));
    const unitCompletions = completions.filter((row) =>
      unitNodeIds.has(row.node_id),
    );
    const completionMap = this.toCompletionMap(unitCompletions);
    const progressNodeSet = new Set(
      progress
        .filter((row) => unitNodeIds.has(row.node_id))
        .map((row) => row.node_id),
    );

    const decorated = this.decorateNodes(
      nodes,
      completionMap,
      progressNodeSet,
    );

    return {
      unit_id: unit.id,
      unit_title: unit.title,
      nodes: decorated,
      progress: this.summarizeUnit(unitId, decorated),
    };
  }

  // ─── Leaderboard (former RPC aptitude_unit_leaderboard) ──────────────────

  async getLeaderboard(unitId: string, userId: string, institutionId: string) {
    await this.fetchUnitOrFail(unitId);

    const rows = await this.many(
      `with totals as (
         select c.user_id,
                sum(c.xp_earned)::bigint as total_xp,
                count(*)::bigint as nodes_completed
           from prep.aptitude_node_completion c
           join prep.aptitude_nodes n on n.id = c.node_id
          where n.unit_id = $1::uuid and n.is_active = true
          group by c.user_id
       ),
       eligible as (
         select t.user_id, t.total_xp, t.nodes_completed,
                a.full_name, coalesce(a.avatar_no,1) as avatar_no
           from totals t
           join core.accounts a on a.id = t.user_id
           join core.institution_memberships m
             on m.account_id = a.id and m.status = 'active'
          where (m.legacy_role = 'student' or m.persona = 'student')
            and ($2::uuid is null or m.institution_id = $2::uuid)
       ),
       ranked as (
         select row_number() over (
                  order by total_xp desc, nodes_completed desc, full_name asc
                ) as rank,
                user_id, total_xp, nodes_completed, full_name, avatar_no
           from eligible
       )
       select r.rank, r.user_id, r.full_name as display_name, r.avatar_no,
              r.total_xp, r.nodes_completed, (r.user_id = $3::uuid) as is_me
         from ranked r
        where r.rank <= 25 or r.user_id = $3::uuid
        order by r.rank asc`,
      [unitId, institutionId || null, userId],
    );

    const entries = (rows ?? []).map((row: any) => ({
      rank: Number(row.rank),
      user_id: row.user_id,
      display_name: row.display_name,
      avatar_no: row.avatar_no ?? 1,
      total_xp: Number(row.total_xp ?? 0),
      nodes_completed: Number(row.nodes_completed ?? 0),
      is_me: !!row.is_me,
    }));

    return {
      unit_id: unitId,
      entries,
      me: entries.find((entry) => entry.is_me) ?? null,
    };
  }

  // ─── Practice arena & speed modes ───────────────────────────────────────

  async startPractice(userId: string, institutionId: string, dto: any) {
    const mode = dto.mode ?? 'random';
    const count = dto.question_count ?? 10;

    const session = await this.one(
      `insert into prep.aptitude_practice_sessions
         (user_id, institution_id, unit_id, mode, difficulty_level, question_count, time_limit_seconds, status)
       values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,$7,'in_progress')
       returning *`,
      [
        userId,
        institutionId,
        dto.unit_id ?? null,
        mode,
        dto.difficulty_level ?? null,
        count,
        dto.time_limit_seconds ?? null,
      ],
    );

    const QCOLS =
      'id, node_id, question_type, question_text, options, hint, visual_type, visual_config, sort_order, difficulty_level';
    let questions: any[] = [];
    if (mode === 'mistakes') {
      const mistakes = await this.many(
        `select question_id from prep.aptitude_mistakes
          where user_id = $1::uuid and mastered = false limit $2`,
        [userId, count],
      );
      const ids = mistakes.map((row: any) => row.question_id);
      if (ids.length) {
        questions = await this.many(
          `select ${QCOLS} from prep.aptitude_questions
            where id = any($1::uuid[]) and is_active = true`,
          [ids],
        );
      }
    } else if (mode === 'adaptive') {
      let pool: any[];
      if (dto.unit_id) {
        const nodes = await this.fetchUnitNodes(dto.unit_id);
        const nodeIds = nodes.map((node) => node.id);
        if (!nodeIds.length) return { session, questions: [] };
        pool = await this.many(
          `select ${QCOLS} from prep.aptitude_questions
            where is_active = true and node_id = any($1::uuid[])`,
          [nodeIds],
        );
      } else {
        pool = await this.many(
          `select ${QCOLS} from prep.aptitude_questions where is_active = true`,
        );
      }
      if (!pool.length) return { session, questions: [] };

      const stats = await this.fetchStats(userId);
      const progress = await this.fetchProgressRows(userId);

      let target = 2;
      const nodesCompleted = stats.nodes_completed ?? 0;
      if (nodesCompleted >= 12) target = 5;
      else if (nodesCompleted >= 7) target = 4;
      else if (nodesCompleted >= 3) target = 3;
      if (dto.difficulty_level) target = Number(dto.difficulty_level);

      const mistakeRows = await this.many(
        `select question_id from prep.aptitude_mistakes
          where user_id = $1::uuid and mastered = false`,
        [userId],
      );
      const mistakeIds = new Set(
        mistakeRows.map((row: any) => row.question_id),
      );
      const mistakePool = pool.filter((q) => mistakeIds.has(q.id));

      const correctIds = new Set(
        progress.filter((p) => p.is_correct).map((p) => p.question_id),
      );

      const buckets: Record<number, any[]> = {};
      for (let level = 1; level <= 5; level += 1) buckets[level] = [];
      for (const question of pool) {
        const level = Math.min(5, Math.max(1, question.difficulty_level ?? 1));
        buckets[level].push(question);
      }

      const levels = Array.from(
        new Set([
          Math.max(1, target - 1),
          target,
          Math.min(5, target + 1),
        ]),
      );

      const selected: any[] = [];
      const used = new Set<string>();

      for (const question of this.shuffle(mistakePool)) {
        if (selected.length >= count) break;
        if (used.has(question.id)) continue;
        selected.push(question);
        used.add(question.id);
      }

      const levelQueues = levels.map((level) =>
        this.shuffle(buckets[level].filter((q) => !used.has(q.id))),
      );
      for (const queue of levelQueues) {
        queue.sort((a, b) => {
          const aWrong = correctIds.has(a.id) ? 1 : 0;
          const bWrong = correctIds.has(b.id) ? 1 : 0;
          return aWrong - bWrong;
        });
      }

      let progressed = true;
      while (selected.length < count && progressed) {
        progressed = false;
        for (const queue of levelQueues) {
          if (selected.length >= count) break;
          if (queue.length) {
            const question = queue.shift()!;
            if (used.has(question.id)) continue;
            selected.push(question);
            used.add(question.id);
            progressed = true;
          }
        }
      }

      if (selected.length < count) {
        const remaining = this.shuffle(pool.filter((q) => !used.has(q.id)));
        for (const question of remaining) {
          if (selected.length >= count) break;
          selected.push(question);
          used.add(question.id);
        }
      }

      questions = this.shuffle(selected);
    } else {
      const where: string[] = ['is_active = true'];
      const params: unknown[] = [];
      if (dto.difficulty_level) {
        params.push(dto.difficulty_level);
        where.push(`difficulty_level = $${params.length}`);
      }
      if (dto.unit_id) {
        const nodes = await this.fetchUnitNodes(dto.unit_id);
        const nodeIds = nodes.map((node) => node.id);
        if (!nodeIds.length) return { session, questions: [] };
        params.push(nodeIds);
        where.push(`node_id = any($${params.length}::uuid[])`);
      }
      questions = await this.many(
        `select ${QCOLS} from prep.aptitude_questions where ${where.join(' and ')}`,
        params,
      );
      questions = this.shuffle(questions).slice(0, count);
    }

    if (mode === 'mistakes') {
      questions = this.shuffle(questions).slice(0, count);
    }

    return { session, questions };
  }

  async submitPractice(userId: string, sessionId: string, answers: any[]) {
    const session = await this.db.maybeOne<any>(
      `select * from prep.aptitude_practice_sessions
        where id = $1::uuid and user_id = $2::uuid limit 1`,
      [sessionId, userId],
    );
    if (!session) throw new NotFoundException('Practice session not found');

    const result = await this.gradeAnswers(answers);
    const gradedMap = new Map(
      result.graded.map((item: any) => [item.question_id, item]),
    );

    for (const answer of answers.filter((a) => gradedMap.has(a.question_id))) {
      const graded = gradedMap.get(answer.question_id)!;
      await this.db.query(
        `insert into prep.aptitude_practice_answers
           (session_id, question_id, answer, is_correct, time_taken_ms, xp_earned)
         values ($1::uuid,$2::uuid,$3,$4,$5,$6)
         on conflict (session_id, question_id) do update
           set answer = excluded.answer, is_correct = excluded.is_correct,
               time_taken_ms = excluded.time_taken_ms, xp_earned = excluded.xp_earned`,
        [
          sessionId,
          answer.question_id,
          answer.answer ?? null,
          graded.isCorrect,
          answer.time_taken_ms ?? 0,
          graded.xpEarned,
        ],
      );
    }

    await this.recordMistakes(userId, result.graded);

    await this.db.query(
      `update prep.aptitude_practice_sessions
          set status = 'completed', score = $2, correct_count = $3,
              xp_earned = $4, completed_at = now()
        where id = $1::uuid`,
      [sessionId, result.correctCount, result.correctCount, result.xpEarned],
    );

    const timeTakenMs = this.sumTimeTaken(answers);
    await this.recordActivity(
      userId,
      session.institution_id,
      'practice',
      sessionId,
      session.unit_id,
      answers.length,
      result.correctCount,
      result.xpEarned,
      timeTakenMs,
    );
    return {
      session_id: sessionId,
      score: result.correctCount,
      correct_count: result.correctCount,
      total: answers.length,
      accuracy_pct: answers.length
        ? Math.round((result.correctCount / answers.length) * 100)
        : 0,
      xp_earned: result.xpEarned,
    };
  }

  async startSpeed(userId: string, institutionId: string, mode: string, unitId?: string) {
    const limits: Record<string, number> = {
      '60_second_sprint': 60,
      '3_minute_blitz': 180,
      '5_question_round': 300,
      survival: 300,
      perfect_run: 300,
    };
    const countByMode: Record<string, number> = {
      '60_second_sprint': 20,
      '3_minute_blitz': 30,
      '5_question_round': 5,
      survival: 50,
      perfect_run: 20,
    };

    const run = await this.one(
      `insert into prep.aptitude_speed_runs
         (user_id, institution_id, mode, unit_id, time_limit_seconds, status)
       values ($1::uuid,$2::uuid,$3,$4::uuid,$5,'in_progress')
       returning *`,
      [
        userId,
        institutionId,
        mode,
        unitId ?? null,
        limits[mode] ?? 300,
      ],
    );

    const QCOLS =
      'id, node_id, question_type, question_text, options, hint, visual_type, visual_config, sort_order, difficulty_level';
    let data: any[];
    if (unitId) {
      const nodes = await this.fetchUnitNodes(unitId);
      const ids = nodes.map((node) => node.id);
      if (!ids.length) return { run, questions: [] };
      data = await this.many(
        `select ${QCOLS} from prep.aptitude_questions
          where is_active = true and node_id = any($1::uuid[])`,
        [ids],
      );
    } else {
      data = await this.many(
        `select ${QCOLS} from prep.aptitude_questions where is_active = true`,
      );
    }

    return { run, questions: this.shuffle(data ?? []).slice(0, countByMode[mode] ?? 20) };
  }

  async submitSpeed(userId: string, runId: string, answers: any[]) {
    const run = await this.db.maybeOne<any>(
      `select * from prep.aptitude_speed_runs
        where id = $1::uuid and user_id = $2::uuid limit 1`,
      [runId, userId],
    );
    if (!run) throw new NotFoundException('Speed run not found');

    const result = await this.gradeAnswers(answers);
    await this.recordMistakes(userId, result.graded);

    await this.db.query(
      `update prep.aptitude_speed_runs
          set status = 'completed', question_count = $2, correct_count = $3,
              score = $4, xp_earned = $5, completed_at = now()
        where id = $1::uuid`,
      [runId, answers.length, result.correctCount, result.correctCount, result.xpEarned],
    );

    await this.recordActivity(
      userId,
      run.institution_id,
      'speed',
      runId,
      run.unit_id,
      answers.length,
      result.correctCount,
      result.xpEarned,
      this.sumTimeTaken(answers),
    );
    return {
      run_id: runId,
      correct_count: result.correctCount,
      total: result.total,
      xp_earned: result.xpEarned,
      accuracy_pct: answers.length
        ? Math.round((result.correctCount / answers.length) * 100)
        : 0,
    };
  }

  // ─── Mock tests & contests ─────────────────────────────────────────────

  async getMockTests(institutionId: string) {
    const data = institutionId
      ? await this.many(
          `select * from prep.aptitude_mock_tests
            where (institution_id is null or institution_id = $1::uuid)
              and is_published = true
            order by sort_order asc`,
          [institutionId],
        )
      : await this.many(
          `select * from prep.aptitude_mock_tests
            where institution_id is null and is_published = true
            order by sort_order asc`,
        );
    return { tests: data ?? [] };
  }

  async startMockTest(userId: string, institutionId: string, testId: string) {
    const test = await this.db.maybeOne<any>(
      `select * from prep.aptitude_mock_tests
        where id = $1::uuid and is_published = true limit 1`,
      [testId],
    );
    if (!test) throw new NotFoundException('Mock test not found');

    const attempt = await this.one(
      `insert into prep.aptitude_mock_attempts (test_id, user_id, institution_id, status)
       values ($1::uuid,$2::uuid,$3::uuid,'in_progress') returning *`,
      [testId, userId, institutionId],
    );

    const links = await this.many(
      `select question_id, section_name, sort_order, marks
         from prep.aptitude_mock_test_questions
        where test_id = $1::uuid order by sort_order asc`,
      [testId],
    );
    const ids = links.map((link: any) => link.question_id);
    let questions: any[] = [];
    if (ids.length) {
      questions = await this.many(
        `select id, question_type, question_text, options, hint, visual_type, visual_config, sort_order, difficulty_level
           from prep.aptitude_questions
          where id = any($1::uuid[]) and is_active = true`,
        [ids],
      );
    }

    return { test, attempt, questions };
  }

  async submitMockTest(userId: string, institutionId: string, testId: string, dto: any) {
    const attempt = await this.db.maybeOne<any>(
      `select * from prep.aptitude_mock_attempts
        where test_id = $1::uuid and user_id = $2::uuid and status = 'in_progress'
        order by started_at desc limit 1`,
      [testId, userId],
    );
    if (!attempt) throw new NotFoundException('Active mock test attempt not found');

    const answers = dto.answers ?? [];
    const result = await this.gradeAnswers(answers);
    const gradedMap = new Map(
      result.graded.map((item: any) => [item.question_id, item]),
    );

    for (const answer of answers.filter((a: any) => gradedMap.has(a.question_id))) {
      const graded = gradedMap.get(answer.question_id)!;
      await this.db.query(
        `insert into prep.aptitude_mock_attempt_answers
           (attempt_id, question_id, answer, is_correct, time_taken_ms)
         values ($1::uuid,$2::uuid,$3,$4,$5)
         on conflict (attempt_id, question_id) do update
           set answer = excluded.answer, is_correct = excluded.is_correct,
               time_taken_ms = excluded.time_taken_ms`,
        [
          attempt.id,
          answer.question_id,
          answer.answer ?? null,
          graded.isCorrect,
          answer.time_taken_ms ?? 0,
        ],
      );
    }

    await this.recordMistakes(userId, result.graded);

    const answeredCount = answers.filter(
      (answer: any) => String(answer.answer ?? '').trim().length > 0,
    ).length;
    const unansweredCount = Math.max(0, answers.length - answeredCount);
    const incorrectCount = Math.max(
      0,
      answeredCount - result.correctCount,
    );
    const accuracy = answers.length
      ? Math.round((result.correctCount / answers.length) * 100)
      : 0;

    await this.db.query(
      `update prep.aptitude_mock_attempts
          set status = 'submitted', score = $2, correct_count = $3,
              incorrect_count = $4, unanswered_count = $5, accuracy_pct = $6,
              submitted_at = now(), time_taken_seconds = $7
        where id = $1::uuid`,
      [
        attempt.id,
        result.correctCount,
        result.correctCount,
        incorrectCount,
        unansweredCount,
        accuracy,
        dto.time_taken_seconds ?? Math.round(this.sumTimeTaken(answers) / 1000),
      ],
    );

    await this.recordActivity(
      userId,
      institutionId,
      'mock_test',
      attempt.id,
      null,
      answers.length,
      result.correctCount,
      result.xpEarned,
      this.sumTimeTaken(answers),
    );
    return {
      attempt_id: attempt.id,
      score: result.correctCount,
      correct_count: result.correctCount,
      total: answers.length,
      accuracy_pct: accuracy,
      xp_earned: result.xpEarned,
    };
  }

  // ─── Contest status helpers ─────────────────────────────────────────────

  private contestStatus(contest: any): ContestStatus {
    if (contest?.status === 'cancelled') return 'cancelled';
    if (!contest?.is_published) return 'draft';
    const now = Date.now();
    const startsAt = contest.starts_at ? new Date(contest.starts_at).getTime() : null;
    const endsAt = contest.ends_at ? new Date(contest.ends_at).getTime() : null;
    if (startsAt && now < startsAt) return 'upcoming';
    if (endsAt && now > endsAt) return 'completed';
    return 'live';
  }

  private contestDeadline(contest: any, attempt: any): string | null {
    if (!attempt?.started_at) return contest?.ends_at ?? null;
    const durationMs = Math.max(0, Number(contest?.duration_seconds ?? 0)) * 1000;
    const attemptEnd = new Date(attempt.started_at).getTime() + durationMs;
    const contestEnd = contest?.ends_at ? new Date(contest.ends_at).getTime() : Infinity;
    return new Date(Math.min(attemptEnd, contestEnd)).toISOString();
  }

  private assertContestShape(dto: any, existing?: any) {
    const startsAt = dto.starts_at ?? existing?.starts_at;
    const endsAt = dto.ends_at ?? existing?.ends_at;
    if (!startsAt || !endsAt) {
      throw new BadRequestException('Contest start and end times are required.');
    }
    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      throw new BadRequestException('Contest end time must be after the start time.');
    }
    return { startsAt, endsAt };
  }

  private async normalizeContestQuestions(questions: any[]) {
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new BadRequestException('Select at least one aptitude question.');
    }
    const seen = new Set<string>();
    for (const item of questions) {
      if (!item?.question_id) {
        throw new BadRequestException('Every contest question needs a question_id.');
      }
      if (seen.has(item.question_id)) {
        throw new BadRequestException('A question can only appear once in a contest.');
      }
      seen.add(item.question_id);
    }
    const ids = Array.from(seen);
    const data = await this.many(
      `select id, is_active from prep.aptitude_questions where id = any($1::uuid[])`,
      [ids],
    );
    const activeIds = new Set(
      data.filter((row: any) => row.is_active).map((row: any) => row.id),
    );
    const missing = ids.filter((id) => !activeIds.has(id));
    if (missing.length) {
      throw new BadRequestException(
        'Some selected questions no longer exist or are inactive.',
      );
    }
    return questions.map((item, index) => ({
      question_id: item.question_id,
      marks: Math.max(0, Number(item.marks ?? 1)),
      sort_order: Number(item.sort_order ?? (index + 1) * 1000),
    }));
  }

  private async replaceContestQuestions(contestId: string, rows: any[]) {
    await this.db.query(
      `delete from prep.aptitude_contest_questions where contest_id = $1::uuid`,
      [contestId],
    );
    for (const row of rows) {
      await this.db.query(
        `insert into prep.aptitude_contest_questions (contest_id, question_id, marks, sort_order)
         values ($1::uuid,$2::uuid,$3,$4)`,
        [contestId, row.question_id, row.marks, row.sort_order],
      );
    }
  }

  private async contestQuestionsWithMarks(contestId: string) {
    const links = await this.many(
      `select question_id, sort_order, marks
         from prep.aptitude_contest_questions
        where contest_id = $1::uuid order by sort_order asc`,
      [contestId],
    );
    const ids = links.map((link: any) => link.question_id);
    if (!ids.length) return [];
    const questions = await this.many(
      `select id, node_id, question_type, question_text, options, hint, visual_type, visual_config, sort_order, difficulty_level
         from prep.aptitude_questions
        where id = any($1::uuid[]) and is_active = true`,
      [ids],
    );
    const questionMap = new Map(
      questions.map((question: any) => [question.id, question]),
    );
    return links
      .map((link: any) => {
        const question: any = questionMap.get(link.question_id);
        if (!question) return null;
        return {
          ...question,
          marks: Number(link.marks ?? 1),
          sort_order: link.sort_order,
        };
      })
      .filter(Boolean);
  }

  // ─── Contest admin ──────────────────────────────────────────────────────

  async listAdminContests(filters: {
    search?: string;
    status?: string;
    institutionId?: string;
  }) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filters.institutionId) {
      params.push(filters.institutionId);
      where.push(`institution_id = $${params.length}::uuid`);
    }
    if (filters.search) {
      params.push(`%${filters.search}%`);
      where.push(`title ilike $${params.length}`);
    }
    const contests = await this.many(
      `select * from prep.aptitude_contests
        ${where.length ? `where ${where.join(' and ')}` : ''}
        order by starts_at desc`,
      params,
    );

    const ids = contests.map((contest: any) => contest.id);
    let linkRows: any[] = [];
    let attemptRows: any[] = [];
    if (ids.length) {
      [linkRows, attemptRows] = await Promise.all([
        this.many(
          `select contest_id, marks from prep.aptitude_contest_questions where contest_id = any($1::uuid[])`,
          [ids],
        ),
        this.many(
          `select contest_id, status from prep.aptitude_contest_attempts where contest_id = any($1::uuid[])`,
          [ids],
        ),
      ]);
    }
    const questionCount = new Map<string, number>();
    const scoreTotal = new Map<string, number>();
    for (const link of linkRows) {
      questionCount.set(
        link.contest_id,
        (questionCount.get(link.contest_id) ?? 0) + 1,
      );
      scoreTotal.set(
        link.contest_id,
        (scoreTotal.get(link.contest_id) ?? 0) + Number(link.marks ?? 0),
      );
    }
    const participantCount = new Map<string, number>();
    const submittedCount = new Map<string, number>();
    for (const attempt of attemptRows) {
      participantCount.set(
        attempt.contest_id,
        (participantCount.get(attempt.contest_id) ?? 0) + 1,
      );
      if (attempt.status === 'submitted') {
        submittedCount.set(
          attempt.contest_id,
          (submittedCount.get(attempt.contest_id) ?? 0) + 1,
        );
      }
    }

    const rows = contests
      .map((contest: any) => ({
        ...contest,
        status: this.contestStatus(contest),
        question_count: questionCount.get(contest.id) ?? contest.question_count ?? 0,
        max_score: scoreTotal.get(contest.id) ?? Number(contest.max_score ?? 0),
        participant_count: participantCount.get(contest.id) ?? 0,
        submitted_count: submittedCount.get(contest.id) ?? 0,
      }))
      .filter((contest: any) =>
        filters.status ? contest.status === filters.status : true,
      );

    return { contests: rows };
  }

  async getAdminContest(contestId: string) {
    const contest = await this.db.maybeOne<any>(
      `select * from prep.aptitude_contests where id = $1::uuid limit 1`,
      [contestId],
    );
    if (!contest) throw new NotFoundException('Contest not found');

    const questions = await this.contestQuestionsWithMarks(contestId);
    const attempts = await this.many(
      `select status, score from prep.aptitude_contest_attempts where contest_id = $1::uuid`,
      [contestId],
    );
    const submitted = attempts.filter(
      (attempt: any) => attempt.status === 'submitted',
    );
    const nodeIds = Array.from(
      new Set(questions.map((question: any) => question.node_id).filter(Boolean)),
    );
    let nodeMap = new Map<string, any>();
    if (nodeIds.length) {
      const nodes = await this.many(
        `select id, title, unit_id, node_number from prep.aptitude_nodes where id = any($1::uuid[])`,
        [nodeIds],
      );
      nodeMap = new Map(nodes.map((node: any) => [node.id, node]));
    }
    const unitIds = Array.from(
      new Set(
        Array.from(nodeMap.values())
          .map((node: any) => node.unit_id)
          .filter(Boolean),
      ),
    );
    let unitMap = new Map<string, any>();
    if (unitIds.length) {
      const units = await this.many(
        `select id, title, category from prep.aptitude_units where id = any($1::uuid[])`,
        [unitIds],
      );
      unitMap = new Map(units.map((unit: any) => [unit.id, unit]));
    }

    return {
      contest: {
        ...contest,
        status: this.contestStatus(contest),
        max_score: questions.reduce(
          (sum: number, question: any) => sum + Number(question.marks ?? 0),
          0,
        ),
        participant_count: attempts.length,
        submitted_count: submitted.length,
        average_score: submitted.length
          ? submitted.reduce(
              (sum: number, attempt: any) => sum + Number(attempt.score ?? 0),
              0,
            ) / submitted.length
          : 0,
      },
      questions: questions.map((question: any) => {
        const node: any = nodeMap.get(question.node_id);
        const unit: any = node ? unitMap.get(node.unit_id) : null;
        return {
          ...question,
          node_title: node?.title ?? null,
          unit_id: node?.unit_id ?? null,
          unit_title: unit?.title ?? null,
          unit_category: unit?.category ?? null,
        };
      }),
    };
  }

  async createAdminContest(dto: any, userId: string) {
    const { startsAt, endsAt } = this.assertContestShape(dto);
    const questions = await this.normalizeContestQuestions(dto.questions);
    const maxScore = questions.reduce(
      (sum, question) => sum + Number(question.marks ?? 0),
      0,
    );

    const contest = await this.one(
      `insert into prep.aptitude_contests
         (title, description, institution_id, starts_at, ends_at,
          duration_seconds, question_count, max_score, is_published, created_by, status)
       values ($1,$2,$3::uuid,$4,$5,$6,$7,$8,$9,$10::uuid,'upcoming')
       returning *`,
      [
        dto.title,
        dto.description ?? null,
        dto.institution_id ?? null,
        startsAt,
        endsAt,
        Number(dto.duration_seconds ?? 1800),
        questions.length,
        maxScore,
        !!dto.is_published,
        userId,
      ],
    );

    await this.replaceContestQuestions(contest.id, questions);
    return this.getAdminContest(contest.id);
  }

  async updateAdminContest(contestId: string, dto: any) {
    const existing = await this.db.maybeOne<any>(
      `select * from prep.aptitude_contests where id = $1::uuid limit 1`,
      [contestId],
    );
    if (!existing) throw new NotFoundException('Contest not found');

    const { startsAt, endsAt } = this.assertContestShape(dto, existing);
    const patch: any = {
      starts_at: startsAt,
      ends_at: endsAt,
      updated_at: new Date().toISOString(),
    };
    if (dto.title !== undefined) patch.title = dto.title;
    if (dto.description !== undefined) patch.description = dto.description;
    if (dto.institution_id !== undefined) {
      patch.institution_id = dto.institution_id ?? null;
    }
    if (dto.duration_seconds !== undefined) {
      patch.duration_seconds = Number(dto.duration_seconds);
    }
    if (dto.is_published !== undefined) patch.is_published = !!dto.is_published;

    if (dto.questions !== undefined) {
      const cnt = await this.db.one<any>(
        `select count(*)::text as count from prep.aptitude_contest_attempts where contest_id = $1::uuid`,
        [contestId],
      );
      if (Number(cnt.count ?? 0) > 0) {
        throw new BadRequestException(
          'Questions are locked because students have already started this contest.',
        );
      }
      const questions = await this.normalizeContestQuestions(dto.questions);
      patch.question_count = questions.length;
      patch.max_score = questions.reduce(
        (sum, question) => sum + Number(question.marks ?? 0),
        0,
      );
      await this.replaceContestQuestions(contestId, questions);
    }

    await this.updateReturning('aptitude_contests', contestId, patch);
    return this.getAdminContest(contestId);
  }

  async deleteAdminContest(contestId: string) {
    const existing = await this.db.maybeOne<any>(
      `select id from prep.aptitude_contests where id = $1::uuid limit 1`,
      [contestId],
    );
    if (!existing) throw new NotFoundException('Contest not found');
    const cnt = await this.db.one<any>(
      `select count(*)::text as count from prep.aptitude_contest_attempts where contest_id = $1::uuid`,
      [contestId],
    );
    if (Number(cnt.count ?? 0) > 0) {
      throw new BadRequestException(
        'This contest has attempts and cannot be deleted. Unpublish it instead.',
      );
    }
    await this.db.query(`delete from prep.aptitude_contests where id = $1::uuid`, [
      contestId,
    ]);
    return { id: contestId, deleted: true };
  }

  async listAdminQuestions(filters: {
    search?: string;
    unitId?: string;
    difficulty?: number;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(filters.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(filters.limit ?? 25)));

    let nodeIds: string[] | null = null;
    if (filters.unitId) {
      const nodes = await this.many(
        `select id from prep.aptitude_nodes where unit_id = $1::uuid`,
        [filters.unitId],
      );
      nodeIds = nodes.map((node: any) => node.id);
      if (!nodeIds.length) {
        return { questions: [], total: 0, page, limit, total_pages: 0 };
      }
    }

    const where: string[] = [];
    const params: unknown[] = [];
    if (filters.search) {
      params.push(`%${filters.search}%`);
      where.push(`question_text ilike $${params.length}`);
    }
    if (nodeIds) {
      params.push(nodeIds);
      where.push(`node_id = any($${params.length}::uuid[])`);
    }
    if (filters.difficulty) {
      params.push(filters.difficulty);
      where.push(`difficulty_level = $${params.length}`);
    }
    const whereSql = where.length ? `where ${where.join(' and ')}` : '';
    const from = (page - 1) * limit;

    const [data, countRes] = await Promise.all([
      this.many(
        `select id, node_id, question_type, question_text, options, correct_answer, hint, visual_type, visual_config, difficulty_level, is_active
           from prep.aptitude_questions
           ${whereSql}
           order by id asc limit $${params.length + 1} offset $${params.length + 2}`,
        [...params, limit, from],
      ),
      this.db.one<any>(
        `select count(*)::text as count from prep.aptitude_questions ${whereSql}`,
        params,
      ),
    ]);

    const rows = data ?? [];
    const ids = Array.from(
      new Set(rows.map((row: any) => row.node_id).filter(Boolean)),
    );
    let nodeMap = new Map<string, any>();
    let unitMap = new Map<string, any>();
    if (ids.length) {
      const nodes = await this.many(
        `select id, title, node_number, unit_id from prep.aptitude_nodes where id = any($1::uuid[])`,
        [ids],
      );
      nodeMap = new Map(nodes.map((node: any) => [node.id, node]));
      const unitIds = Array.from(
        new Set(
          nodes.map((node: any) => node.unit_id).filter(Boolean),
        ),
      );
      if (unitIds.length) {
        const units = await this.many(
          `select id, title, category from prep.aptitude_units where id = any($1::uuid[])`,
          [unitIds],
        );
        unitMap = new Map(units.map((unit: any) => [unit.id, unit]));
      }
    }

    const total = Number(countRes.count ?? rows.length);
    return {
      questions: rows.map((row: any) => {
        const node: any = nodeMap.get(row.node_id);
        const unit: any = node ? unitMap.get(node.unit_id) : null;
        return {
          ...row,
          node_title: node?.title ?? null,
          node_number: node?.node_number ?? null,
          unit_id: node?.unit_id ?? null,
          unit_title: unit?.title ?? null,
          unit_category: unit?.category ?? null,
        };
      }),
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
    };
  }

  async listAdminUnits() {
    const data = await this.many(
      `select id, title, slug, category, difficulty, emoji, estimated_minutes, sort_order
         from prep.aptitude_units order by sort_order asc`,
    );
    return { units: data ?? [] };
  }

  // ─── Content CRUD (admin) ───────────────────────────────────────────────

  async createUnit(dto: any) {
    const slug =
      dto.slug ??
      String(dto.title ?? '')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    return this.one(
      `insert into prep.aptitude_units
         (slug, title, description, category, difficulty, estimated_minutes, emoji, accent_color, sort_order, is_active)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
      [
        slug,
        dto.title,
        dto.description ?? null,
        dto.category ?? 'Arithmetic',
        dto.difficulty ?? 'beginner',
        dto.estimated_minutes ?? 20,
        dto.emoji ?? '🧠',
        dto.accent_color ?? '#1E8C81',
        dto.sort_order ?? 1000,
        dto.is_active ?? true,
      ],
    );
  }

  async updateUnit(id: string, dto: any) {
    const patch: any = { updated_at: new Date().toISOString() };
    if (dto.title !== undefined) patch.title = dto.title;
    if (dto.slug !== undefined) patch.slug = dto.slug;
    if (dto.description !== undefined) patch.description = dto.description;
    if (dto.category !== undefined) patch.category = dto.category;
    if (dto.difficulty !== undefined) patch.difficulty = dto.difficulty;
    if (dto.estimated_minutes !== undefined) patch.estimated_minutes = dto.estimated_minutes;
    if (dto.emoji !== undefined) patch.emoji = dto.emoji;
    if (dto.accent_color !== undefined) patch.accent_color = dto.accent_color;
    if (dto.sort_order !== undefined) patch.sort_order = dto.sort_order;
    if (dto.is_active !== undefined) patch.is_active = dto.is_active;
    const data = await this.updateReturning('aptitude_units', id, patch);
    if (!data) throw new NotFoundException('Aptitude unit not found');
    return data;
  }

  async deleteUnit(id: string) {
    await this.db.query(`delete from prep.aptitude_units where id = $1::uuid`, [id]);
    return { id, deleted: true };
  }

  async listNodes(unitId: string) {
    const data = await this.many(
      `select id, unit_id, node_number, title, concept, sort_order, is_active
         from prep.aptitude_nodes where unit_id = $1::uuid order by sort_order asc`,
      [unitId],
    );
    return { nodes: data ?? [] };
  }

  async createNode(dto: any) {
    return this.one(
      `insert into prep.aptitude_nodes (unit_id, node_number, title, concept, sort_order, is_active)
       values ($1::uuid,$2,$3,$4,$5,$6) returning *`,
      [
        dto.unit_id,
        dto.node_number,
        dto.title,
        dto.concept ?? null,
        dto.sort_order ?? dto.node_number * 100,
        dto.is_active ?? true,
      ],
    );
  }

  async updateNode(id: string, dto: any) {
    const patch: any = { updated_at: new Date().toISOString() };
    if (dto.unit_id !== undefined) patch.unit_id = dto.unit_id;
    if (dto.node_number !== undefined) patch.node_number = dto.node_number;
    if (dto.title !== undefined) patch.title = dto.title;
    if (dto.concept !== undefined) patch.concept = dto.concept;
    if (dto.sort_order !== undefined) patch.sort_order = dto.sort_order;
    if (dto.is_active !== undefined) patch.is_active = dto.is_active;
    const data = await this.updateReturning('aptitude_nodes', id, patch);
    if (!data) throw new NotFoundException('Aptitude node not found');
    return data;
  }

  async deleteNode(id: string) {
    await this.db.query(`delete from prep.aptitude_nodes where id = $1::uuid`, [id]);
    return { id, deleted: true };
  }

  async listCards(nodeId: string) {
    const data = await this.many(
      `select id, node_id, card_type, title, body, visual_type, visual_config, sort_order
         from prep.aptitude_cards where node_id = $1::uuid order by sort_order asc`,
      [nodeId],
    );
    return { cards: data ?? [] };
  }

  async createCard(dto: any) {
    return this.one(
      `insert into prep.aptitude_cards (node_id, card_type, title, body, visual_type, visual_config, sort_order)
       values ($1::uuid,$2,$3,$4,$5,$6::jsonb,$7) returning *`,
      [
        dto.node_id,
        dto.card_type ?? 'concept',
        dto.title,
        dto.body ?? null,
        dto.visual_type ?? 'none',
        JSON.stringify(dto.visual_config ?? {}),
        dto.sort_order ?? 1000,
      ],
    );
  }

  async updateCard(id: string, dto: any) {
    const patch: any = { updated_at: new Date().toISOString() };
    if (dto.node_id !== undefined) patch.node_id = dto.node_id;
    if (dto.card_type !== undefined) patch.card_type = dto.card_type;
    if (dto.title !== undefined) patch.title = dto.title;
    if (dto.body !== undefined) patch.body = dto.body;
    if (dto.visual_type !== undefined) patch.visual_type = dto.visual_type;
    if (dto.visual_config !== undefined) patch.visual_config = dto.visual_config;
    if (dto.sort_order !== undefined) patch.sort_order = dto.sort_order;
    const data = await this.updateReturning('aptitude_cards', id, patch);
    if (!data) throw new NotFoundException('Aptitude card not found');
    return data;
  }

  async deleteCard(id: string) {
    await this.db.query(`delete from prep.aptitude_cards where id = $1::uuid`, [id]);
    return { id, deleted: true };
  }

  async createQuestion(dto: any) {
    return this.one(
      `insert into prep.aptitude_questions
         (node_id, question_type, question_text, options, correct_answer, accepted_answers,
          hint, visual_type, visual_config, sort_order, difficulty_level, is_active)
       values ($1::uuid,$2,$3,$4::jsonb,$5,$6::jsonb,$7,$8,$9::jsonb,$10,$11,$12)
       returning *`,
      [
        dto.node_id,
        dto.question_type,
        dto.question_text,
        dto.options != null ? JSON.stringify(dto.options) : null,
        dto.correct_answer,
        JSON.stringify(dto.accepted_answers ?? []),
        dto.hint ?? null,
        dto.visual_type ?? 'none',
        JSON.stringify(dto.visual_config ?? {}),
        dto.sort_order ?? 1000,
        dto.difficulty_level ?? 1,
        dto.is_active ?? true,
      ],
    );
  }

  async updateQuestion(id: string, dto: any) {
    const patch: any = { updated_at: new Date().toISOString() };
    if (dto.node_id !== undefined) patch.node_id = dto.node_id;
    if (dto.question_type !== undefined) patch.question_type = dto.question_type;
    if (dto.question_text !== undefined) patch.question_text = dto.question_text;
    if (dto.options !== undefined) patch.options = dto.options;
    if (dto.correct_answer !== undefined) patch.correct_answer = dto.correct_answer;
    if (dto.accepted_answers !== undefined) patch.accepted_answers = dto.accepted_answers;
    if (dto.hint !== undefined) patch.hint = dto.hint;
    if (dto.visual_type !== undefined) patch.visual_type = dto.visual_type;
    if (dto.visual_config !== undefined) patch.visual_config = dto.visual_config;
    if (dto.sort_order !== undefined) patch.sort_order = dto.sort_order;
    if (dto.difficulty_level !== undefined) patch.difficulty_level = dto.difficulty_level;
    if (dto.is_active !== undefined) patch.is_active = dto.is_active;
    const data = await this.updateReturning('aptitude_questions', id, patch);
    if (!data) throw new NotFoundException('Aptitude question not found');
    return data;
  }

  async deleteQuestion(id: string) {
    await this.db.query(`delete from prep.aptitude_questions where id = $1::uuid`, [id]);
    return { id, deleted: true };
  }

  // ─── Contest participation ──────────────────────────────────────────────

  async getContests(institutionId: string, userId: string) {
    const contests = institutionId
      ? await this.many(
          `select * from prep.aptitude_contests
            where is_published = true
              and (institution_id is null or institution_id = $1::uuid)
            order by starts_at asc`,
          [institutionId],
        )
      : await this.many(
          `select * from prep.aptitude_contests
            where is_published = true and institution_id is null
            order by starts_at asc`,
        );

    const ids = contests.map((contest: any) => contest.id);
    let linkRows: any[] = [];
    if (ids.length) {
      linkRows = await this.many(
        `select contest_id, marks from prep.aptitude_contest_questions where contest_id = any($1::uuid[])`,
        [ids],
      );
    }
    const questionMeta = new Map<string, { count: number; marks: number }>();
    for (const link of linkRows) {
      const meta = questionMeta.get(link.contest_id) ?? { count: 0, marks: 0 };
      meta.count += 1;
      meta.marks += Number(link.marks ?? 0);
      questionMeta.set(link.contest_id, meta);
    }

    const attempts = await this.many(
      `select contest_id, status, score, rank, submitted_at
         from prep.aptitude_contest_attempts where user_id = $1::uuid`,
      [userId],
    );
    const attemptMap = new Map(attempts.map((attempt: any) => [attempt.contest_id, attempt]));
    return {
      contests: contests.map((contest: any) => {
        const meta = questionMeta.get(contest.id);
        return {
          ...contest,
          status: this.contestStatus(contest),
          question_count: meta?.count ?? contest.question_count ?? 0,
          max_score: meta?.marks ?? Number(contest.max_score ?? 0),
          my_attempt: attemptMap.get(contest.id) ?? null,
        };
      }),
    };
  }

  async startContest(userId: string, institutionId: string, contestId: string) {
    const contest = await this.db.maybeOne<any>(
      `select * from prep.aptitude_contests
        where id = $1::uuid and is_published = true limit 1`,
      [contestId],
    );
    if (
      !contest ||
      (contest.institution_id && contest.institution_id !== institutionId)
    ) {
      throw new NotFoundException('Contest not found');
    }

    const status = this.contestStatus(contest);
    if (status === 'cancelled') {
      throw new BadRequestException('This contest has been cancelled.');
    }
    if (status === 'upcoming') {
      throw new BadRequestException('This contest has not started yet.');
    }
    if (status === 'completed' || status === 'draft') {
      throw new BadRequestException('This contest has already ended.');
    }

    let attempt = await this.db.maybeOne<any>(
      `select * from prep.aptitude_contest_attempts
        where contest_id = $1::uuid and user_id = $2::uuid limit 1`,
      [contestId, userId],
    );

    if (attempt?.status === 'submitted') {
      throw new BadRequestException('You have already submitted this contest.');
    }

    if (!attempt) {
      attempt = await this.one(
        `insert into prep.aptitude_contest_attempts (contest_id, user_id, status)
         values ($1::uuid,$2::uuid,'in_progress') returning *`,
        [contestId, userId],
      );
    } else if (attempt.status === 'abandoned') {
      attempt = await this.one(
        `update prep.aptitude_contest_attempts
            set status = 'in_progress', started_at = now()
          where id = $1::uuid returning *`,
        [attempt.id],
      );
    }

    const deadlineAt = this.contestDeadline(contest, attempt);
    if (deadlineAt && Date.now() > new Date(deadlineAt).getTime()) {
      throw new BadRequestException('Your time for this contest has ended.');
    }

    const questions = await this.contestQuestionsWithMarks(contestId);
    return {
      contest: { ...contest, status },
      attempt: { ...attempt, deadline_at: deadlineAt },
      questions,
      max_score: questions.reduce(
        (sum: number, question: any) => sum + Number(question.marks ?? 0),
        0,
      ),
    };
  }

  async submitContest(userId: string, contestId: string, answers: any[]) {
    const contest = await this.db.maybeOne<any>(
      `select * from prep.aptitude_contests where id = $1::uuid limit 1`,
      [contestId],
    );
    if (!contest) throw new NotFoundException('Contest not found');

    const attempt = await this.db.maybeOne<any>(
      `select * from prep.aptitude_contest_attempts
        where contest_id = $1::uuid and user_id = $2::uuid limit 1`,
      [contestId, userId],
    );
    if (!attempt) throw new NotFoundException('Contest attempt not found');
    if (attempt.status === 'submitted') {
      throw new BadRequestException('You have already submitted this contest.');
    }

    const deadlineAt = this.contestDeadline(contest, attempt);
    if (
      deadlineAt &&
      Date.now() > new Date(deadlineAt).getTime() + 30_000
    ) {
      throw new BadRequestException('The contest window has closed.');
    }

    const questions = await this.contestQuestionsWithMarks(contestId);
    const allowedQuestionIds = new Set(
      questions.map((question: any) => question.id),
    );
    const scopedAnswers = (answers ?? []).filter((answer) =>
      allowedQuestionIds.has(answer.question_id),
    );
    const marksMap = new Map(
      questions.map((question: any) => [
        question.id,
        Number(question.marks ?? 0),
      ]),
    );
    const result = await this.gradeAnswers(scopedAnswers);
    const gradedMap = new Map(
      result.graded.map((item: any) => [item.question_id, item]),
    );

    let score = 0;
    for (const answer of scopedAnswers.filter(
      (a) => gradedMap.has(a.question_id) && marksMap.has(a.question_id),
    )) {
      const graded: any = gradedMap.get(answer.question_id);
      const marks = graded.isCorrect ? Number(marksMap.get(answer.question_id) ?? 0) : 0;
      score += marks;
      await this.db.query(
        `insert into prep.aptitude_contest_answers
           (attempt_id, question_id, answer, is_correct, time_taken_ms, marks_awarded)
         values ($1::uuid,$2::uuid,$3,$4,$5,$6)
         on conflict (attempt_id, question_id) do update
           set answer = excluded.answer, is_correct = excluded.is_correct,
               time_taken_ms = excluded.time_taken_ms, marks_awarded = excluded.marks_awarded`,
        [
          attempt.id,
          answer.question_id,
          answer.answer ?? null,
          graded.isCorrect,
          answer.time_taken_ms ?? 0,
          marks,
        ],
      );
    }

    await this.recordMistakes(userId, result.graded);
    const submittedAt = new Date().toISOString();
    await this.db.query(
      `update prep.aptitude_contest_attempts
          set status = 'submitted', score = $2, correct_count = $3, submitted_at = $4
        where id = $1::uuid`,
      [attempt.id, score, result.correctCount, submittedAt],
    );

    await this.recordActivity(
      userId,
      contest.institution_id ?? null,
      'contest',
      contestId,
      null,
      questions.length,
      result.correctCount,
      result.xpEarned,
      this.sumTimeTaken(scopedAnswers),
    );

    await this.recomputeContestRanks(contestId);
    const ranked = await this.db.maybeOne<any>(
      `select rank from prep.aptitude_contest_attempts where id = $1::uuid limit 1`,
      [attempt.id],
    );

    return {
      contest_id: contestId,
      attempt_id: attempt.id,
      score,
      max_score: questions.reduce(
        (sum: number, question: any) => sum + Number(question.marks ?? 0),
        0,
      ),
      correct_count: result.correctCount,
      total: questions.length,
      rank: ranked?.rank ?? null,
      submitted_at: submittedAt,
      xp_earned: result.xpEarned,
    };
  }

  async getContestLeaderboard(
    contestId: string,
    userId: string,
    institutionId: string,
  ) {
    const contest = await this.db.maybeOne<any>(
      `select * from prep.aptitude_contests where id = $1::uuid limit 1`,
      [contestId],
    );
    if (
      !contest ||
      (contest.institution_id && contest.institution_id !== institutionId)
    ) {
      throw new NotFoundException('Contest not found');
    }

    const rows = await this.many(
      `select id, user_id, score, correct_count, status, submitted_at, rank
         from prep.aptitude_contest_attempts
        where contest_id = $1::uuid and status = 'submitted'
        order by score desc, submitted_at asc`,
      [contestId],
    );

    const userIds = Array.from(new Set(rows.map((row: any) => row.user_id)));
    let nameById = new Map<string, string>();
    if (userIds.length) {
      const users = await this.many(
        `select id, full_name from core.accounts where id = any($1::uuid[])`,
        [userIds],
      );
      nameById = new Map(
        users.map((user: any) => [user.id, user.full_name]),
      );
    }

    const entries = rows.map((row: any, index: number) => ({
      rank: row.rank ?? index + 1,
      user_id: row.user_id,
      display_name: nameById.get(row.user_id) ?? 'Student',
      score: Number(row.score ?? 0),
      correct_count: Number(row.correct_count ?? 0),
      submitted_at: row.submitted_at,
      is_me: row.user_id === userId,
    }));

    return {
      contest_id: contestId,
      title: contest.title,
      max_score: Number(contest.max_score ?? 0),
      entries,
      me: entries.find((entry) => entry.is_me) ?? null,
    };
  }

  private async recomputeContestRanks(contestId: string) {
    const rows = await this.many(
      `select id, score, submitted_at
         from prep.aptitude_contest_attempts
        where contest_id = $1::uuid and status = 'submitted'
        order by score desc, submitted_at asc`,
      [contestId],
    );
    await Promise.all(
      rows.map((row: any, index: number) =>
        this.db.query(
          `update prep.aptitude_contest_attempts set rank = $1 where id = $2::uuid`,
          [index + 1, row.id],
        ),
      ),
    );
  }

  // ─── Mistakes, formulas & analytics ────────────────────────────────────

  async getMistakes(userId: string) {
    const mistakes = await this.many(
      `select * from prep.aptitude_mistakes
        where user_id = $1::uuid order by last_mistake_at desc`,
      [userId],
    );
    const ids = mistakes.map((row: any) => row.question_id);
    let questions: any[] = [];
    if (ids.length) {
      questions = await this.many(
        `select id, question_type, question_text, options, hint, visual_type, visual_config, sort_order, difficulty_level
           from prep.aptitude_questions
          where id = any($1::uuid[]) and is_active = true`,
        [ids],
      );
    }
    const questionMap = new Map(questions.map((question: any) => [question.id, question]));
    return { mistakes: mistakes.map((mistake: any) => ({ ...mistake, question: questionMap.get(mistake.question_id) ?? null })) };
  }

  async masterMistake(userId: string, questionId: string) {
    const data = await this.db.maybeOne<any>(
      `update prep.aptitude_mistakes
          set mastered = true, mastered_at = now()
        where user_id = $1::uuid and question_id = $2::uuid
        returning *`,
      [userId, questionId],
    );
    if (!data) throw new NotFoundException('Mistake not found');
    return data;
  }

  async getFormulas(userId: string) {
    const [formulas, savedRows] = await Promise.all([
      this.many(
        `select * from prep.aptitude_formula_shortcuts
          where is_published = true order by sort_order asc`,
      ),
      this.many(
        `select shortcut_id from prep.aptitude_saved_shortcuts where user_id = $1::uuid`,
        [userId],
      ),
    ]);
    const saved = new Set(savedRows.map((row: any) => row.shortcut_id));
    return { formulas: formulas.map((formula: any) => ({ ...formula, is_saved: saved.has(formula.id) })) };
  }

  async saveFormula(userId: string, shortcutId: string) {
    const formula = await this.db.maybeOne<any>(
      `select id from prep.aptitude_formula_shortcuts where id = $1::uuid limit 1`,
      [shortcutId],
    );
    if (!formula) throw new NotFoundException('Formula or shortcut not found');
    return this.one(
      `insert into prep.aptitude_saved_shortcuts (user_id, shortcut_id)
       values ($1::uuid,$2::uuid)
       on conflict (user_id, shortcut_id) do update set shortcut_id = excluded.shortcut_id
       returning *`,
      [userId, shortcutId],
    );
  }

  async unsaveFormula(userId: string, shortcutId: string) {
    await this.db.query(
      `delete from prep.aptitude_saved_shortcuts
        where user_id = $1::uuid and shortcut_id = $2::uuid`,
      [userId, shortcutId],
    );
    return { shortcut_id: shortcutId, saved: false };
  }

  async getAnalytics(userId: string) {
    const [stats, activityRows, mistakeRows, practiceRows, units] =
      await Promise.all([
        this.fetchStats(userId),
        this.many(
          `select * from prep.aptitude_activity_events
            where user_id = $1::uuid order by created_at desc limit 100`,
          [userId],
        ),
        this.many(
          `select question_id, mistake_count, mastered from prep.aptitude_mistakes where user_id = $1::uuid`,
          [userId],
        ),
        this.many(
          `select unit_id, score, correct_count, question_count, xp_earned, completed_at
             from prep.aptitude_practice_sessions
            where user_id = $1::uuid and status = 'completed'
            order by completed_at desc limit 30`,
          [userId],
        ),
        this.fetchActiveUnits(),
      ]);

    const unitMap = new Map(units.map((unit: any) => [unit.id, unit]));
    const totalCorrect = activityRows.reduce((sum: number, row: any) => sum + (row.correct_count ?? 0), 0);
    const totalQuestions = activityRows.reduce((sum: number, row: any) => sum + (row.question_count ?? 0), 0);
    const averageTime = totalQuestions ? Math.round(activityRows.reduce((sum: number, row: any) => sum + (row.time_taken_ms ?? 0), 0) / totalQuestions) : 0;

    const unitBuckets = new Map<
      string,
      { question_count: number; correct_count: number }
    >();
    for (const row of activityRows) {
      if (!row.unit_id) continue;
      const bucket = unitBuckets.get(row.unit_id) ?? {
        question_count: 0,
        correct_count: 0,
      };
      bucket.question_count += row.question_count ?? 0;
      bucket.correct_count += row.correct_count ?? 0;
      unitBuckets.set(row.unit_id, bucket);
    }

    const unitBreakdown = Array.from(unitBuckets.entries())
      .map(([unitId, bucket]) => {
        const unit: any = unitMap.get(unitId);
        return {
          unit_id: unitId,
          title: unit?.title ?? 'Unknown unit',
          category: unit?.category ?? 'General',
          question_count: bucket.question_count,
          correct_count: bucket.correct_count,
          accuracy_pct: bucket.question_count
            ? Math.round((bucket.correct_count / bucket.question_count) * 100)
            : 0,
        };
      })
      .sort((a, b) => a.accuracy_pct - b.accuracy_pct);

    const categoryBuckets = new Map<
      string,
      { question_count: number; correct_count: number }
    >();
    for (const row of unitBreakdown) {
      const bucket = categoryBuckets.get(row.category) ?? {
        question_count: 0,
        correct_count: 0,
      };
      bucket.question_count += row.question_count;
      bucket.correct_count += row.correct_count;
      categoryBuckets.set(row.category, bucket);
    }

    const categoryBreakdown = Array.from(categoryBuckets.entries())
      .map(([category, bucket]) => ({
        category,
        question_count: bucket.question_count,
        correct_count: bucket.correct_count,
        accuracy_pct: bucket.question_count
          ? Math.round((bucket.correct_count / bucket.question_count) * 100)
          : 0,
      }))
      .sort((a, b) => a.accuracy_pct - b.accuracy_pct);

    return {
      stats,
      accuracy_pct: totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
      average_time_ms: averageTime,
      mistakes_count: mistakeRows.filter((row: any) => !row.mastered).length,
      mastered_count: mistakeRows.filter((row: any) => row.mastered).length,
      recent_practice: practiceRows.map((row: any) => ({
        ...row,
        unit_title: unitMap.get(row.unit_id)?.title ?? null,
      })),
      unit_breakdown: unitBreakdown,
      weakest_units: unitBreakdown
        .filter((unit) => unit.question_count >= 5)
        .slice(0, 3),
      category_breakdown: categoryBreakdown,
      activity_breakdown: activityRows.reduce((acc: Record<string, number>, row: any) => { acc[row.activity_type] = (acc[row.activity_type] ?? 0) + 1; return acc; }, {}),
    };
  }

  // ─── Shared grading helpers ─────────────────────────────────────────────

  private answerMatches(correctAnswer: string, acceptedAnswers: any[], answer: string) {
    const normalize = (value: string) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    const normalized = normalize(answer);
    return normalize(correctAnswer) === normalized || (acceptedAnswers ?? []).some((item: string) => normalize(String(item)) === normalized);
  }

  private async gradeAnswers(answers: any[]) {
    const ids = (answers ?? []).map((answer) => answer.question_id);
    let questions: any[] = [];
    if (ids.length) {
      questions = await this.many(
        `select id, correct_answer, accepted_answers, difficulty_level
           from prep.aptitude_questions where id = any($1::uuid[])`,
        [ids],
      );
    }
    const map = new Map(questions.map((question: any) => [question.id, question]));
    let correctCount = 0;
    let xpEarned = 0;
    const graded = (answers ?? [])
      .filter((answer) => map.has(answer.question_id))
      .map((answer) => {
        const question: any = map.get(answer.question_id);
        const isCorrect = this.answerMatches(
          question.correct_answer,
          question.accepted_answers,
          answer.answer,
        );
        const questionXp = isCorrect
          ? Math.max(1, question?.difficulty_level ?? 1) * 10
          : 0;
        if (isCorrect) {
          correctCount += 1;
          xpEarned += questionXp;
        }
        return {
          question_id: answer.question_id,
          answer: answer.answer,
          isCorrect,
          difficulty_level: question?.difficulty_level ?? 1,
          xpEarned: questionXp,
        };
      });
    return { correctCount, xpEarned, total: answers?.length ?? 0, graded };
  }

  private async recordMistakes(userId: string, graded: any[]) {
    const wrongById = new Map<string, any>();
    for (const item of graded ?? []) {
      if (item.isCorrect || String(item.answer ?? '').trim().length === 0) {
        continue;
      }
      if (!wrongById.has(item.question_id)) {
        wrongById.set(item.question_id, item);
      }
    }
    const wrong = Array.from(wrongById.values());
    if (!wrong.length) return;

    const ids = wrong.map((item) => item.question_id);
    const existing = await this.many(
      `select question_id, mistake_count from prep.aptitude_mistakes
        where user_id = $1::uuid and question_id = any($2::uuid[])`,
      [userId, ids],
    );

    const countMap = new Map(
      existing.map((row: any) => [
        row.question_id,
        row.mistake_count ?? 0,
      ]),
    );

    for (const item of wrong) {
      await this.db.query(
        `insert into prep.aptitude_mistakes
           (user_id, question_id, mistake_count, last_answer, mastered, last_mistake_at)
         values ($1::uuid,$2::uuid,$3,$4,false,now())
         on conflict (user_id, question_id) do update
           set mistake_count = excluded.mistake_count,
               last_answer = excluded.last_answer,
               mastered = false,
               last_mistake_at = now()`,
        [
          userId,
          item.question_id,
          (countMap.get(item.question_id) ?? 0) + 1,
          item.answer ?? null,
        ],
      );
    }
  }

  private sumTimeTaken(answers: any[]) {
    return (answers ?? []).reduce(
      (sum, answer) => sum + (answer.time_taken_ms ?? 0),
      0,
    );
  }

  private shuffle<T>(items: T[]): T[] {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swapWith = Math.floor(Math.random() * (index + 1));
      [result[index], result[swapWith]] = [result[swapWith], result[index]];
    }
    return result;
  }

  private async recordActivity(userId: string, institutionId: string | null, activityType: string, activityId: string, unitId: string | null, questionCount: number, correctCount: number, xpEarned: number, timeTakenMs = 0) {
    await this.db.query(
      `insert into prep.aptitude_activity_events
         (user_id, institution_id, activity_type, activity_id, unit_id,
          question_count, correct_count, incorrect_count, time_taken_ms, xp_earned)
       values ($1::uuid,$2::uuid,$3,$4::uuid,$5::uuid,$6,$7,$8,$9,$10)`,
      [
        userId,
        institutionId,
        activityType,
        activityId,
        unitId,
        questionCount,
        correctCount,
        Math.max(0, questionCount - correctCount),
        timeTakenMs,
        xpEarned,
      ],
    );
  }

  // ─── Internal queries ─────────────────────────────────────────────────────
  private async fetchActiveUnits() {
    return this.many(
      `select * from prep.aptitude_units
        where is_active = true order by sort_order asc`,
    );
  }

  private async fetchUnitOrFail(unitId: string) {
    const data = await this.db.maybeOne<any>(
      `select * from prep.aptitude_units where id = $1::uuid limit 1`,
      [unitId],
    );
    if (!data) throw new NotFoundException('Aptitude unit not found');
    return data;
  }

  private async fetchAllNodes(): Promise<AptitudeNodeRow[]> {
    return this.many(
      `select id, unit_id, node_number, title, concept, sort_order
         from prep.aptitude_nodes where is_active = true order by sort_order asc`,
    ) as Promise<AptitudeNodeRow[]>;
  }

  private async fetchUnitNodes(unitId: string): Promise<AptitudeNodeRow[]> {
    return this.many(
      `select id, unit_id, node_number, title, concept, sort_order
         from prep.aptitude_nodes
        where unit_id = $1::uuid and is_active = true order by sort_order asc`,
      [unitId],
    ) as Promise<AptitudeNodeRow[]>;
  }

  private async fetchNodeOrFail(nodeId: string): Promise<AptitudeNodeRow> {
    const data = await this.db.maybeOne<any>(
      `select id, unit_id, node_number, title, concept, sort_order
         from prep.aptitude_nodes
        where id = $1::uuid and is_active = true limit 1`,
      [nodeId],
    );
    if (!data) throw new NotFoundException('Aptitude node not found');
    return data as AptitudeNodeRow;
  }

  private async fetchCompletions(userId: string): Promise<CompletionRow[]> {
    return this.many(
      `select node_id, completed_at, xp_earned, bonus_xp, is_perfect, streak_days
         from prep.aptitude_node_completion where user_id = $1::uuid`,
      [userId],
    ) as Promise<CompletionRow[]>;
  }

  private async fetchProgressRows(userId: string): Promise<ProgressRow[]> {
    return this.many(
      `select node_id, question_id, is_correct, ever_failed, answer_given, attempts, xp_earned
         from prep.aptitude_user_progress where user_id = $1::uuid`,
      [userId],
    ) as Promise<ProgressRow[]>;
  }

  private async fetchCards(nodeId: string) {
    return this.many(
      `select id, node_id, card_type, title, body, visual_type, visual_config, sort_order
         from prep.aptitude_cards where node_id = $1::uuid order by sort_order asc`,
      [nodeId],
    );
  }

  private async fetchQuestions(nodeId: string) {
    return this.many(
      `select id, node_id, question_type, question_text, options, correct_answer, hint, visual_type, visual_config, sort_order, difficulty_level
         from prep.aptitude_questions
        where node_id = $1::uuid and is_active = true order by sort_order asc`,
      [nodeId],
    );
  }

  private async fetchStats(userId: string) {
    const data = await this.db.maybeOne<any>(
      `select total_xp, nodes_completed, current_streak, longest_streak, last_activity_date
         from prep.aptitude_user_stats where user_id = $1::uuid limit 1`,
      [userId],
    );
    return {
      total_xp: data?.total_xp ?? 0,
      nodes_completed: data?.nodes_completed ?? 0,
      current_streak: data?.current_streak ?? 0,
      longest_streak: data?.longest_streak ?? 0,
      last_activity_date: data?.last_activity_date ?? null,
    };
  }

  private async fetchContentCounts(unitId: string) {
    const nodes = await this.many(
      `select id from prep.aptitude_nodes
        where unit_id = $1::uuid and is_active = true`,
      [unitId],
    );

    const nodeIds = nodes.map((node: any) => node.id);
    const cards = new Map<string, number>();
    const questions = new Map<string, number>();

    if (nodeIds.length === 0) return { cards, questions };

    const [cardsResult, questionsResult] = await Promise.all([
      this.many(
        `select node_id from prep.aptitude_cards where node_id = any($1::uuid[])`,
        [nodeIds],
      ),
      this.many(
        `select node_id from prep.aptitude_questions
          where node_id = any($1::uuid[]) and is_active = true`,
        [nodeIds],
      ),
    ]);

    for (const row of cardsResult) {
      cards.set(row.node_id, (cards.get(row.node_id) ?? 0) + 1);
    }
    for (const row of questionsResult) {
      questions.set(row.node_id, (questions.get(row.node_id) ?? 0) + 1);
    }

    return { cards, questions };
  }

  // ─── Internal helpers ─────────────────────────────────────────────────────

  private groupNodesByUnit(nodes: AptitudeNodeRow[]) {
    const map = new Map<string, AptitudeNodeRow[]>();
    for (const node of nodes) {
      const list = map.get(node.unit_id) ?? [];
      list.push(node);
      map.set(node.unit_id, list);
    }
    return map;
  }

  private countNodesByUnit(nodes: AptitudeNodeRow[]) {
    const counts = new Map<string, number>();
    for (const node of nodes) {
      counts.set(node.unit_id, (counts.get(node.unit_id) ?? 0) + 1);
    }
    return counts;
  }

  private toCompletionMap(completions: CompletionRow[]) {
    return new Map(completions.map((row) => [row.node_id, row]));
  }

  private decorateNodes(
    nodes: AptitudeNodeRow[],
    completionMap: Map<string, CompletionRow>,
    progressNodeSet: Set<string>,
  ): DecoratedNode[] {
    const sorted = [...nodes].sort(
      (a, b) => Number(a.sort_order) - Number(b.sort_order) || a.node_number - b.node_number,
    );

    let unlocked = true;

    return sorted.map((node) => {
      const completion = completionMap.get(node.id);
      let state: NodeState;

      if (completion) {
        state = 'completed';
      } else if (!unlocked) {
        state = 'locked';
      } else if (progressNodeSet.has(node.id)) {
        state = 'in_progress';
      } else {
        state = 'available';
      }

      if (!completion) unlocked = false;

      return {
        ...node,
        state,
        xp_earned: completion?.xp_earned ?? 0,
        bonus_xp: completion?.bonus_xp ?? 0,
        is_perfect: completion?.is_perfect ?? false,
        completed_at: completion?.completed_at ?? null,
      };
    });
  }

  private summarizeUnit(unitId: string, nodes: DecoratedNode[]) {
    const totalNodes = nodes.length;
    const completed = nodes.filter(
      (node) => node.state === 'completed',
    ).length;
    const totalXp = nodes.reduce((sum, node) => sum + node.xp_earned, 0);

    return {
      unit_id: unitId,
      nodes_completed: completed,
      total_nodes: totalNodes,
      progress_pct:
        totalNodes > 0 ? Math.round((completed / totalNodes) * 100) : 0,
      total_xp: totalXp,
      is_completed: totalNodes > 0 && completed === totalNodes,
    };
  }

  private async assertNodeUnlocked(userId: string, node: AptitudeNodeRow) {
    const [nodes, completions, progress] = await Promise.all([
      this.fetchUnitNodes(node.unit_id),
      this.fetchCompletions(userId),
      this.fetchProgressRows(userId),
    ]);

    const unitNodeIds = new Set(nodes.map((item) => item.id));
    const completionMap = this.toCompletionMap(
      completions.filter((row) => unitNodeIds.has(row.node_id)),
    );
    const progressNodeSet = new Set(
      progress
        .filter((row) => unitNodeIds.has(row.node_id))
        .map((row) => row.node_id),
    );

    const decorated = this.decorateNodes(
      nodes,
      completionMap,
      progressNodeSet,
    );
    const target = decorated.find((item) => item.id === node.id);

    if (!target) throw new NotFoundException('Aptitude node not found');
    if (target.state === 'locked') {
      throw new ForbiddenException(
        'Complete the previous node to unlock this one.',
      );
    }
  }
}
