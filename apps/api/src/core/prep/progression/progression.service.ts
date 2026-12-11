import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { LevelService } from './level.service';
import { StreakService } from './streak.service';
import {
  XP_VALUES,
  COIN_VALUES,
  REWARD_ACTIONS,
  PASS_THRESHOLD,
  INACTIVE_DAYS_THRESHOLD,
} from './progression.constants';
import {
  isInstitutionAdminUser,
  isStudentUser,
  isTeacherUser,
  legacyRoleOf,
} from '../../../common/utils/legacy-role';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';

interface LeaderboardFilters {
  scope: 'institution' | 'department' | 'class';
  scopeId?: string;
  period: 'weekly' | 'monthly' | 'all';
  limit: number;
}

@Injectable()
export class ProgressionService {
  private readonly logger = new Logger(ProgressionService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly levelService: LevelService,
    private readonly streakService: StreakService,
  ) {}

  private localToday(tzOffsetMin = 0): string {
    return new Date(Date.now() + (tzOffsetMin ?? 0) * 60000)
      .toISOString()
      .slice(0, 10);
  }

  private computeStreak(
    currentStreak: number,
    lastActivityDate: string | Date | null,
    tzOffsetMin = 0,
  ) {
    // StreakService works in server-local days; feed it a Date at the
    // student-local today so tz offsets are honoured.
    const today = new Date(`${this.localToday(tzOffsetMin)}T00:00:00Z`);
    return this.streakService.computeNextStreak(
      currentStreak,
      lastActivityDate,
      today,
    );
  }

  // ─── Student stats ────────────────────────────────────────────────────────

  async getMyStats(
    studentId: string,
    institutionId?: string | null,
    tzOffsetMin?: number,
  ) {
    const stats = await this.db.maybeOne<any>(
      `select * from prep.student_stats where student_id = $1::uuid limit 1`,
      [studentId],
    );

    const current = stats ?? {
      total_xp: 0,
      total_coins: 0,
      current_level: 1,
      current_streak: 0,
      longest_streak: 0,
      modules_completed: 0,
      last_activity_date: null,
    };

    const progress = await this.db
      .query<any>(
        `select summary_read_xp_awarded, flashcards_xp_awarded, first_completed_at
           from lms.module_progress where student_id = $1::uuid`,
        [studentId],
      )
      .then((r) => r.rows);

    const summariesRead = progress.filter(
      (p: any) => p.summary_read_xp_awarded,
    ).length;
    const flashcardsCompleted = progress.filter(
      (p: any) => p.flashcards_xp_awarded,
    ).length;

    const earned = await this.getEarnedAchievements(studentId);
    const catalog = await this.getAchievementCatalog();

    return {
      stats: {
        ...current,
        current_level: this.levelService.levelFromXp(current.total_xp ?? 0),
      },
      level: this.levelService.levelInfo(current.total_xp ?? 0),
      counts: { summariesRead, flashcardsCompleted },
      achievements: {
        earned,
        catalog: catalog.map((a: any) => ({
          ...a,
          earned: earned.some((e: any) => e.key === a.key),
        })),
      },
      daily_challenge: await this.getTodaysDailyChallenge(
        studentId,
        institutionId ?? undefined,
        tzOffsetMin,
      ),
    };
  }

  // ─── Student stats (viewing another student) ─────────────────────────────

  async getStudentStats(
    requester: AuthUser | string,
    requesterRoleOrTarget: string,
    targetUserId?: string | number,
    tzOffsetMin?: number,
  ) {
    // Back-compat signature: (requesterId, requesterRole, targetUserId, tz)
    // New signature: (requester: AuthUser, targetUserId, tz)
    let requesterId: string;
    let requesterRole: string | null;
    let targetId: string;
    let tz = 0;
    if (typeof requester === 'string') {
      requesterId = requester;
      requesterRole = requesterRoleOrTarget;
      targetId = targetUserId as string;
      tz = tzOffsetMin ?? 0;
    } else {
      requesterId = requester.id;
      requesterRole = legacyRoleOf(requester);
      targetId = requesterRoleOrTarget;
      tz = targetUserId ? Number(targetUserId) || 0 : 0;
      if (typeof targetUserId === 'number') tz = targetUserId;
    }

    const target = await this.db.maybeOne<any>(
      `select a.id,
              m.legacy_role as role,
              m.institution_id,
              m.persona
         from core.accounts a
         left join core.institution_memberships m
           on m.account_id = a.id and m.status = 'active'
        where a.id = $1::uuid
        limit 1`,
      [targetId],
    );
    if (!target) throw new NotFoundException('Student not found');
    const targetRole = target.role ?? target.persona;
    // In Selaura a student is persona='student' / legacy_role='student'.
    // If the account has a membership we require it to be a student;
    // accounts without any membership are treated as not-a-student only
    // when a non-student role is positively known.
    if (targetRole && targetRole !== 'student') {
      throw new NotFoundException('Target user is not a student');
    }

    const isAdminLike =
      typeof requester !== 'string' ? isInstitutionAdminUser(requester) : false;
    if (!isAdminLike && (requesterRole === 'teacher' || requesterRole === 'student')) {
      let requesterInstitutionId: string | null = null;
      if (typeof requester !== 'string') {
        requesterInstitutionId = requester.institutionId ?? null;
      } else {
        const req = await this.db.maybeOne<any>(
          `select institution_id from core.institution_memberships
            where account_id = $1::uuid and status = 'active' limit 1`,
          [requesterId],
        );
        requesterInstitutionId = req?.institution_id ?? null;
      }
      if (!requesterInstitutionId || requesterInstitutionId !== target.institution_id) {
        throw new ForbiddenException('You do not have access to this student');
      }
    }

    const stats = await this.db.maybeOne<any>(
      `select * from prep.student_stats where student_id = $1::uuid limit 1`,
      [targetId],
    );
    const current = stats ?? {
      total_xp: 0,
      total_coins: 0,
      current_level: 1,
      current_streak: 0,
      longest_streak: 0,
      modules_completed: 0,
      last_activity_date: null,
    };

    const progress = await this.db
      .query<any>(
        `select summary_read_xp_awarded, flashcards_xp_awarded, first_completed_at
           from lms.module_progress where student_id = $1::uuid`,
        [targetId],
      )
      .then((r) => r.rows);

    const summariesRead = progress.filter(
      (p: any) => p.summary_read_xp_awarded,
    ).length;
    const flashcardsCompleted = progress.filter(
      (p: any) => p.flashcards_xp_awarded,
    ).length;

    const earned = await this.getEarnedAchievements(targetId);
    const catalog = await this.getAchievementCatalog();

    return {
      stats: {
        ...current,
        current_level: this.levelService.levelFromXp(current.total_xp ?? 0),
      },
      level: this.levelService.levelInfo(current.total_xp ?? 0),
      counts: { summariesRead, flashcardsCompleted },
      achievements: {
        earned,
        catalog: catalog.map((a: any) => ({
          ...a,
          earned: earned.some((e: any) => e.key === a.key),
        })),
      },
      daily_challenge: null,
    };
  }

  // ─── Achievements ─────────────────────────────────────────────────────────

  async getAchievements(studentId: string) {
    const catalog = await this.getAchievementCatalog();
    const earned = await this.getEarnedAchievements(studentId);
    return {
      catalog: catalog.map((a: any) => ({
        ...a,
        earned: earned.some((e: any) => e.key === a.key),
        earned_at: earned.find((e: any) => e.key === a.key)?.earned_at ?? null,
      })),
    };
  }

  private async getEarnedAchievements(studentId: string) {
    const rows = await this.db
      .query<any>(
        `select id, achievement_key, earned_at
           from prep.student_achievements
          where student_id = $1::uuid`,
        [studentId],
      )
      .then((r) => r.rows);
    return rows.map((a: any) => ({
      id: a.id,
      key: a.achievement_key,
      earned_at: a.earned_at,
    }));
  }

  private async getAchievementCatalog() {
    return this.db
      .query<any>(
        `select key, name, description, icon, xp_reward, coins_reward
           from prep.achievement_definitions
          order by key`,
      )
      .then((r) => r.rows);
  }

  // ─── Study actions (summary read / flashcards completed) ──────────────────

  async markSummaryRead(
    studentId: string,
    institutionId: string,
    assessmentId: string,
    tzOffsetMin = 0,
  ) {
    return this.markStudyAction(
      studentId,
      institutionId,
      assessmentId,
      REWARD_ACTIONS.SUMMARY_READ,
      XP_VALUES.SUMMARY_READ,
      COIN_VALUES.SUMMARY_READ,
      tzOffsetMin,
    );
  }

  async markFlashcardsCompleted(
    studentId: string,
    institutionId: string,
    assessmentId: string,
    tzOffsetMin = 0,
  ) {
    return this.markStudyAction(
      studentId,
      institutionId,
      assessmentId,
      REWARD_ACTIONS.FLASHCARDS_COMPLETED,
      XP_VALUES.FLASHCARDS_COMPLETED,
      COIN_VALUES.FLASHCARDS_COMPLETED,
      tzOffsetMin,
    );
  }

  private async markStudyAction(
    studentId: string,
    institutionId: string,
    assessmentId: string,
    action: 'summary_read' | 'flashcards_completed',
    xp: number,
    coins: number,
    tzOffsetMin = 0,
  ) {
    const assessment = await this.db.maybeOne<any>(
      `select id, subject_id from lms.assessments
        where id = $1::uuid and status = 'published' limit 1`,
      [assessmentId],
    );
    if (!assessment) {
      throw new NotFoundException('Assessment not found or not published');
    }

    // Target table uses student_account_id (not student_id).
    const enrollment = await this.db.maybeOne<any>(
      `select id from lms.student_enrollments
        where student_account_id = $1::uuid and subject_id = $2::uuid limit 1`,
      [studentId, assessment.subject_id],
    );
    if (!enrollment) {
      throw new NotFoundException('You are not enrolled in this subject');
    }

    try {
      const result = await this.recordStudyActionTx(
        studentId,
        institutionId,
        assessmentId,
        action,
        xp,
        coins,
        tzOffsetMin,
      );
      return this.enrichResult(result);
    } catch (error) {
      this.logger.error(
        `record_study_action failed (${action}): ${(error as Error).message}`,
      );
      return { awarded: false, reason: 'unavailable' };
    }
  }

  private async recordStudyActionTx(
    studentId: string,
    institutionId: string,
    assessmentId: string,
    action: 'summary_read' | 'flashcards_completed',
    xp: number,
    coins: number,
    tzOffsetMin = 0,
  ) {
    const today = this.localToday(tzOffsetMin);
    return this.db.transaction(async (client) => {
      const progRes = await client.query(
        `select * from lms.module_progress
          where student_id = $1::uuid and assessment_id = $2::uuid for update`,
        [studentId, assessmentId],
      );
      let prog = progRes.rows[0];
      let already = false;
      const column =
        action === 'summary_read'
          ? 'summary_read_xp_awarded'
          : 'flashcards_xp_awarded';

      if (!prog) {
        const ins = await client.query(
          `insert into lms.module_progress
             (student_id, assessment_id, institution_id, completion_count,
              summary_read_xp_awarded, flashcards_xp_awarded, xp_awarded, coins_awarded)
           values ($1::uuid,$2::uuid,$3::uuid,0,$4,$5,false,false)
           returning *`,
          [
            studentId,
            assessmentId,
            institutionId ?? null,
            action === 'summary_read',
            action === 'flashcards_completed',
          ],
        );
        prog = ins.rows[0];
        // New row: this action was just awarded (flag set on insert), but
        // the original RPC treated a fresh insert as not-yet-awarded.
        already = false;
      } else {
        already = !!prog[column];
        await client.query(
          `update lms.module_progress
              set ${column} = true, updated_at = now()
            where id = $1::uuid`,
          [prog.id],
        );
      }

      if (already) {
        return { awarded: false };
      }

      const statsRes = await client.query(
        `select * from prep.student_stats where student_id = $1::uuid for update`,
        [studentId],
      );
      let stats = statsRes.rows[0];
      if (!stats) {
        const ins = await client.query(
          `insert into prep.student_stats
             (student_id, institution_id, total_xp, total_coins, current_level,
              current_streak, longest_streak, last_activity_date, modules_completed)
           values ($1::uuid,$2::uuid,$3,$4,$5,1,1,$6::date,0)
           returning *`,
          [
            studentId,
            institutionId ?? null,
            xp,
            coins,
            this.levelService.levelFromXp(xp),
            today,
          ],
        );
        stats = ins.rows[0];
      } else {
        const next = this.computeStreak(
          stats.current_streak ?? 0,
          stats.last_activity_date,
          tzOffsetMin,
        );
        const longest = Math.max(stats.longest_streak ?? 0, next.currentStreak);
        const newXp = (stats.total_xp ?? 0) + xp;
        const upd = await client.query(
          `update prep.student_stats
              set total_xp = total_xp + $2,
                  total_coins = total_coins + $3,
                  current_level = $4,
                  current_streak = $5,
                  longest_streak = $6,
                  last_activity_date = $7::date,
                  updated_at = now()
            where id = $1::uuid
            returning *`,
          [
            stats.id,
            xp,
            coins,
            this.levelService.levelFromXp(newXp),
            next.currentStreak,
            longest,
            today,
          ],
        );
        stats = upd.rows[0];
      }

      await client.query(
        `insert into prep.xp_transactions
           (student_id, institution_id, action, reference_id, reference_type, xp, coins)
         values ($1::uuid,$2::uuid,$3,$4::uuid,'assessment',$5,$6)`,
        [studentId, institutionId ?? null, action, assessmentId, xp, coins],
      );

      const achievementsUnlocked: any[] = [];
      const milestoneKey =
        action === 'summary_read' ? 'summary_reader' : 'flashcard_master';
      const milestoneName =
        action === 'summary_read' ? 'Summary Reader' : 'Flashcard Master';
      const cntRes = await client.query(
        `select count(*)::int as cnt from lms.module_progress
          where student_id = $1::uuid and ${column} = true`,
        [studentId],
      );
      // The update above is in this transaction, so the count includes it.
      if ((cntRes.rows[0]?.cnt ?? 0) >= 10) {
        const ach = await client.query(
          `insert into prep.student_achievements (student_id, achievement_key)
           values ($1::uuid,$2)
           on conflict (student_id, achievement_key) do nothing
           returning *`,
          [studentId, milestoneKey],
        );
        if (ach.rows[0]) {
          achievementsUnlocked.push({ key: milestoneKey, name: milestoneName });
        }
      }

      return {
        awarded: true,
        action,
        xp,
        coins,
        stats: {
          total_xp: stats.total_xp,
          total_coins: stats.total_coins,
          current_level: stats.current_level,
          current_streak: stats.current_streak,
          longest_streak: stats.longest_streak,
        },
        achievements_unlocked: achievementsUnlocked,
      };
    });
  }

  // ─── Assessment completion ────────────────────────────────────────────────

  async processAssessmentCompletion(
    studentId: string,
    institutionId: string,
    assessmentId: string,
    percentage: number,
    tzOffsetMin = 0,
  ) {
    const safePercentage = Math.max(
      0,
      Math.min(100, Math.round(percentage || 0)),
    );
    try {
      const result = await this.completeAssessmentTx(
        studentId,
        institutionId,
        assessmentId,
        safePercentage,
        safePercentage >= PASS_THRESHOLD,
        safePercentage >= 100,
        tzOffsetMin,
      );
      return this.enrichResult(result);
    } catch (error) {
      this.logger.error(
        `complete_assessment failed for ${studentId}/${assessmentId}: ${(error as Error).message}`,
      );
      return null;
    }
  }

  private async completeAssessmentTx(
    studentId: string,
    institutionId: string,
    assessmentId: string,
    percentage: number,
    passed: boolean,
    perfect: boolean,
    tzOffsetMin = 0,
  ) {
    const today = this.localToday(tzOffsetMin);
    return this.db.transaction(async (client) => {
      const progRes = await client.query(
        `select * from lms.module_progress
          where student_id = $1::uuid and assessment_id = $2::uuid for update`,
        [studentId, assessmentId],
      );
      let prog = progRes.rows[0];
      let isFirst = false;
      let oldBest: number | null = null;

      if (!prog) {
        const ins = await client.query(
          `insert into lms.module_progress
             (student_id, assessment_id, institution_id,
              first_completed_at, completion_count, best_score, best_score_at,
              xp_awarded, coins_awarded)
           values ($1::uuid,$2::uuid,$3::uuid,now(),1,$4,now(),true,true)
           returning *`,
          [studentId, assessmentId, institutionId ?? null, percentage],
        );
        prog = ins.rows[0];
        isFirst = true;
      } else {
        oldBest = prog.best_score != null ? Number(prog.best_score) : null;
        isFirst = !prog.xp_awarded;
        const upd = await client.query(
          `update lms.module_progress
              set completion_count = completion_count + 1,
                  best_score = greatest(coalesce(best_score,0), $2),
                  best_score_at = case when coalesce(best_score,0) < $2 then now() else best_score_at end,
                  xp_awarded = true,
                  coins_awarded = true,
                  updated_at = now()
            where id = $1::uuid
            returning *`,
          [prog.id, percentage],
        );
        prog = upd.rows[0];
      }

      const improved = oldBest != null && percentage > oldBest;

      const rewards: { action: string; xp: number; coins: number }[] = [];
      let totalXp = 0;
      let totalCoins = 0;
      if (isFirst) {
        rewards.push({
          action: REWARD_ACTIONS.MODULE_COMPLETED,
          xp: XP_VALUES.MODULE_COMPLETED,
          coins: COIN_VALUES.MODULE_COMPLETED,
        });
        totalXp += XP_VALUES.MODULE_COMPLETED;
        totalCoins += COIN_VALUES.MODULE_COMPLETED;
        if (passed) {
          rewards.push({
            action: REWARD_ACTIONS.ASSESSMENT_PASSED,
            xp: XP_VALUES.ASSESSMENT_PASSED,
            coins: COIN_VALUES.ASSESSMENT_PASSED,
          });
          totalXp += XP_VALUES.ASSESSMENT_PASSED;
          totalCoins += COIN_VALUES.ASSESSMENT_PASSED;
        }
        if (perfect) {
          rewards.push({
            action: REWARD_ACTIONS.PERFECT_SCORE_BONUS,
            xp: XP_VALUES.PERFECT_SCORE_BONUS,
            coins: COIN_VALUES.PERFECT_SCORE_BONUS,
          });
          totalXp += XP_VALUES.PERFECT_SCORE_BONUS;
          totalCoins += COIN_VALUES.PERFECT_SCORE_BONUS;
        }
      } else if (improved) {
        rewards.push({
          action: REWARD_ACTIONS.IMPROVEMENT_BONUS,
          xp: XP_VALUES.IMPROVEMENT_BONUS,
          coins: COIN_VALUES.IMPROVEMENT_BONUS,
        });
        totalXp += XP_VALUES.IMPROVEMENT_BONUS;
        totalCoins += COIN_VALUES.IMPROVEMENT_BONUS;
      }

      const statsRes = await client.query(
        `select * from prep.student_stats where student_id = $1::uuid for update`,
        [studentId],
      );
      let stats = statsRes.rows[0];
      if (!stats) {
        const ins = await client.query(
          `insert into prep.student_stats
             (student_id, institution_id, total_xp, total_coins, current_level,
              current_streak, longest_streak, last_activity_date, modules_completed)
           values ($1::uuid,$2::uuid,$3,$4,$5,1,1,$6::date,$7)
           returning *`,
          [
            studentId,
            institutionId ?? null,
            totalXp,
            totalCoins,
            this.levelService.levelFromXp(totalXp),
            today,
            isFirst ? 1 : 0,
          ],
        );
        stats = ins.rows[0];
      } else {
        const next = this.computeStreak(
          stats.current_streak ?? 0,
          stats.last_activity_date,
          tzOffsetMin,
        );
        const longest = Math.max(stats.longest_streak ?? 0, next.currentStreak);
        const newXp = (stats.total_xp ?? 0) + totalXp;
        const upd = await client.query(
          `update prep.student_stats
              set total_xp = total_xp + $2,
                  total_coins = total_coins + $3,
                  current_level = $4,
                  current_streak = $5,
                  longest_streak = $6,
                  last_activity_date = $7::date,
                  modules_completed = modules_completed + $8,
                  updated_at = now()
            where id = $1::uuid
            returning *`,
          [
            stats.id,
            totalXp,
            totalCoins,
            this.levelService.levelFromXp(newXp),
            next.currentStreak,
            longest,
            today,
            isFirst ? 1 : 0,
          ],
        );
        stats = upd.rows[0];
      }

      for (const r of rewards) {
        await client.query(
          `insert into prep.xp_transactions
             (student_id, institution_id, action, reference_id, reference_type, xp, coins, metadata)
           values ($1::uuid,$2::uuid,$3,$4::uuid,'assessment',$5,$6,$7::jsonb)`,
          [
            studentId,
            institutionId ?? null,
            r.action,
            assessmentId,
            r.xp,
            r.coins,
            JSON.stringify({ percentage }),
          ],
        );
      }

      const achievementsUnlocked: any[] = [];
      const tryAch = async (key: string, name: string, cond: boolean) => {
        if (!cond) return;
        const res = await client.query(
          `insert into prep.student_achievements (student_id, achievement_key)
           values ($1::uuid,$2)
           on conflict (student_id, achievement_key) do nothing
           returning *`,
          [studentId, key],
        );
        if (res.rows[0]) achievementsUnlocked.push({ key, name });
      };
      await tryAch('first_module_completed', 'First Steps', isFirst);
      await tryAch('perfect_score', 'Perfect Score', perfect);
      await tryAch('fast_learner', 'Fast Learner', passed && isFirst);
      await tryAch(
        'streak_7_days',
        'Week Warrior',
        (stats.current_streak ?? 0) >= 7,
      );
      await tryAch(
        'streak_30_days',
        'Unstoppable',
        (stats.current_streak ?? 0) >= 30,
      );
      await tryAch('xp_1000', 'Century', (stats.total_xp ?? 0) >= 1000);

      let claimedDaily = false;
      if (isFirst) {
        // Ensure a system-wide challenge for today (institution_id null).
        // Target unique is (institution_id, challenge_date); NULLs are
        // distinct in PG, so guard with NOT EXISTS like the original.
        await client.query(
          `insert into prep.daily_challenges
             (challenge_date, title, description, xp_reward, coins_reward)
           select $1::date, 'Daily Challenge',
                  'Complete any module today to earn bonus rewards.', 80, 20
            where not exists (
              select 1 from prep.daily_challenges where challenge_date = $1::date
            )`,
          [today],
        );
        const dailyRes = await client.query(
          `select id from prep.daily_challenges
            where challenge_date = $1::date
              and (institution_id = $2::uuid or institution_id is null)
            order by institution_id nulls last
            limit 1`,
          [today, institutionId ?? null],
        );
        const dailyId = dailyRes.rows[0]?.id;
        if (dailyId) {
          const claim = await client.query(
            `insert into prep.student_daily_challenges (student_id, challenge_id)
             values ($1::uuid,$2::uuid)
             on conflict (student_id, challenge_id) do nothing
             returning *`,
            [studentId, dailyId],
          );
          if (claim.rows[0]) {
            claimedDaily = true;
            await client.query(
              `insert into prep.xp_transactions
                 (student_id, institution_id, action, reference_id, reference_type, xp, coins)
               values ($1::uuid,$2::uuid,'daily_challenge',$3::uuid,'daily_challenge',80,20)`,
              [studentId, institutionId ?? null, dailyId],
            );
            rewards.push({
              action: REWARD_ACTIONS.DAILY_CHALLENGE,
              xp: XP_VALUES.DAILY_CHALLENGE,
              coins: COIN_VALUES.DAILY_CHALLENGE,
            });
            totalXp += XP_VALUES.DAILY_CHALLENGE;
            totalCoins += COIN_VALUES.DAILY_CHALLENGE;
            // Keep returned stats in sync with the daily bonus.
            stats = (
              await client.query(
                `update prep.student_stats
                    set total_xp = total_xp + 80,
                        total_coins = total_coins + 20,
                        current_level = $2,
                        updated_at = now()
                  where id = $1::uuid
                  returning *`,
                [
                  stats.id,
                  this.levelService.levelFromXp((stats.total_xp ?? 0) + 80),
                ],
              )
            ).rows[0];
          }
        }
      }

      return {
        module_progress: {
          id: prog.id,
          first_completed_at: prog.first_completed_at,
          completion_count: prog.completion_count,
          best_score: prog.best_score,
        },
        is_first_completion: isFirst,
        improved,
        rewards,
        total_xp_earned: totalXp,
        total_coins_earned: totalCoins,
        stats: {
          total_xp: stats.total_xp,
          total_coins: stats.total_coins,
          current_level: stats.current_level,
          current_streak: stats.current_streak,
          longest_streak: stats.longest_streak,
          modules_completed: stats.modules_completed,
          last_activity_date: stats.last_activity_date,
        },
        achievements_unlocked: achievementsUnlocked,
        daily_challenge_claimed: claimedDaily,
      };
    });
  }

  /**
   * Streak-only activity (DSA solves). Mirrors the former
   * `record_dsa_activity` RPC: advances the streak, never awards XP.
   */
  async recordDsaActivity(studentId: string, tzOffsetMin = 0) {
    const today = this.localToday(tzOffsetMin);
    return this.db.transaction(async (client) => {
      const res = await client.query(
        `select * from prep.student_stats where student_id = $1::uuid for update`,
        [studentId],
      );
      let stats = res.rows[0];
      let incremented = true;
      if (!stats) {
        const ins = await client.query(
          `insert into prep.student_stats
             (student_id, institution_id, total_xp, total_coins, current_level,
              current_streak, longest_streak, last_activity_date, modules_completed)
           values ($1::uuid,null,0,0,1,1,1,$2::date,0)
           returning *`,
          [studentId, today],
        );
        stats = ins.rows[0];
      } else {
        const prior = stats.last_activity_date
          ? String(stats.last_activity_date).slice(0, 10)
          : null;
        const next = this.computeStreak(
          stats.current_streak ?? 0,
          stats.last_activity_date,
          tzOffsetMin,
        );
        incremented = prior !== today;
        const longest = Math.max(stats.longest_streak ?? 0, next.currentStreak);
        stats = (
          await client.query(
            `update prep.student_stats
                set current_streak = $2, longest_streak = $3,
                    last_activity_date = $4::date, updated_at = now()
              where id = $1::uuid
              returning *`,
            [stats.id, next.currentStreak, longest, today],
          )
        ).rows[0];
      }
      return {
        recorded: true,
        streak: {
          current_streak: stats.current_streak,
          longest_streak: stats.longest_streak,
          last_activity_date: stats.last_activity_date,
          incremented,
        },
      };
    });
  }

  /** Attach level info + human-readable revision flag to RPC results. */
  private enrichResult(result: any) {
    if (!result) return result;
    const stats = result.stats ?? {};
    return {
      ...result,
      isRevision: result.is_first_completion === false,
      stats: {
        ...stats,
        current_level: this.levelService.levelFromXp(stats.total_xp ?? 0),
      },
    };
  }

  // ─── Leaderboards ─────────────────────────────────────────────────────────

  async getLeaderboard(
    studentId: string,
    institutionId: string,
    filters: LeaderboardFilters,
  ) {
    const { scope, scopeId, period, limit } = filters;

    const studentIds = await this.resolveScopeStudents(
      institutionId,
      scope,
      scopeId,
    );
    if (!studentIds.length) return { scope, period, entries: [] };

    const ids = studentIds.slice(0, 500);

    const statsRows = await this.db
      .query<any>(
        `select * from prep.student_stats where student_id = any($1::uuid[])`,
        [ids],
      )
      .then((r) => r.rows);
    const statsByStudent = new Map(
      statsRows.map((s: any) => [s.student_id, s]),
    );

    let periodXpByStudent = new Map<string, number>();
    if (period === 'weekly' || period === 'monthly') {
      const since = new Date();
      since.setDate(since.getDate() - (period === 'weekly' ? 7 : 30));
      const txs = await this.db
        .query<any>(
          `select student_id, xp from prep.xp_transactions
            where student_id = any($1::uuid[]) and created_at >= $2`,
          [ids, since.toISOString()],
        )
        .then((r) => r.rows);
      periodXpByStudent = txs.reduce(
        (map: Map<string, number>, t: any) =>
          map.set(t.student_id, (map.get(t.student_id) ?? 0) + (t.xp ?? 0)),
        new Map<string, number>(),
      );
    }

    const users = await this.db
      .query<any>(
        `select a.id, a.full_name, a.avatar_no
           from core.accounts a
           join core.institution_memberships m
             on m.account_id = a.id and m.status = 'active'
          where a.id = any($1::uuid[])
            and (m.legacy_role = 'student' or m.persona = 'student')`,
        [ids],
      )
      .then((r) => r.rows);

    const entries = users.map((u: any) => {
      const s = statsByStudent.get(u.id);
      const totalXp =
        period === 'all'
          ? (s?.total_xp ?? 0)
          : (periodXpByStudent.get(u.id) ?? 0);
      return {
        student_id: u.id,
        full_name: u.full_name,
        avatar_no: u.avatar_no ?? 1,
        total_xp: totalXp,
        current_level: this.levelService.levelFromXp(s?.total_xp ?? 0),
        current_streak: s?.current_streak ?? 0,
        longest_streak: s?.longest_streak ?? 0,
        modules_completed: s?.modules_completed ?? 0,
        last_activity_date: s?.last_activity_date ?? null,
        is_me: u.id === studentId,
      };
    });

    entries.sort(
      (a: any, b: any) =>
        b.total_xp - a.total_xp ||
        b.longest_streak - a.longest_streak ||
        String(a.full_name ?? '').localeCompare(String(b.full_name ?? '')),
    );

    return {
      scope,
      period,
      entries: entries
        .slice(0, limit)
        .map((e: any, index: number) => ({ ...e, rank: index + 1 })),
    };
  }

  private async resolveScopeStudents(
    institutionId: string,
    scope: 'institution' | 'department' | 'class',
    scopeId?: string,
  ): Promise<string[]> {
    if (scope === 'institution') {
      const rows = await this.db
        .query<any>(
          `select account_id as id from core.institution_memberships
            where institution_id = $1::uuid and status = 'active'
              and (legacy_role = 'student' or persona = 'student')`,
          [institutionId],
        )
        .then((r) => r.rows);
      return rows.map((u: any) => u.id);
    }

    if (scope === 'department') {
      const rows = await this.db
        .query<any>(
          `select account_id as id from core.institution_memberships
            where institution_id = $1::uuid and status = 'active'
              and (legacy_role = 'student' or persona = 'student')
              and department_id = $2::uuid`,
          [institutionId, scopeId],
        )
        .then((r) => r.rows);
      return rows.map((u: any) => u.id);
    }

    const rows = await this.db
      .query<any>(
        `select student_account_id as student_id from lms.student_enrollments
          where subject_id = $1::uuid`,
        [scopeId],
      )
      .then((r) => r.rows);
    return rows.map((e: any) => e.student_id);
  }

  // ─── Teacher dashboard ────────────────────────────────────────────────────

  async getTeacherClassOverview(teacherId: string, classId: string) {
    // Ownership lookup retained for parity (original bypassed the check).
    await this.db.maybeOne<any>(
      `select id from lms.assessments
        where teacher_id = $1::uuid and subject_id = $2::uuid limit 1`,
      [teacherId, classId],
    );

    const subject = await this.db.maybeOne<any>(
      `select s.id, s.name,
              d.name as department_name
         from lms.subjects s
         left join core.departments d on d.id = s.department_id
        where s.id = $1::uuid limit 1`,
      [classId],
    );
    const subjectShaped = subject
      ? {
          id: subject.id,
          name: subject.name,
          departments: subject.department_name
            ? { name: subject.department_name }
            : null,
        }
      : null;

    if (!subjectShaped) throw new NotFoundException('Class not found');

    const enrollments = await this.db
      .query<any>(
        `select student_account_id as student_id from lms.student_enrollments
          where subject_id = $1::uuid`,
        [classId],
      )
      .then((r) => r.rows);

    const studentIds = enrollments.map((e: any) => e.student_id);
    if (!studentIds.length) {
      return this.emptyClassOverview(subjectShaped);
    }

    const ids = studentIds.slice(0, 1000);

    const [statsRows, progressRows, usersRows] = await Promise.all([
      this.db
        .query<any>(
          `select * from prep.student_stats where student_id = any($1::uuid[])`,
          [ids],
        )
        .then((r) => r.rows),
      this.db
        .query<any>(
          `select student_id, best_score, first_completed_at
             from lms.module_progress where student_id = any($1::uuid[])`,
          [ids],
        )
        .then((r) => r.rows),
      this.db
        .query<any>(
          `select a.id, a.full_name, a.email, a.avatar_no,
                  m.institution_id, m.department_id, m.legacy_role as role
             from core.accounts a
             left join core.institution_memberships m
               on m.account_id = a.id and m.status = 'active'
            where a.id = any($1::uuid[])`,
          [ids],
        )
        .then((r) => r.rows),
    ]);

    const statsByStudent = new Map(
      statsRows.map((s: any) => [s.student_id, s]),
    );
    const bestScoreByStudent = new Map<string, number>();
    for (const p of progressRows) {
      const current = bestScoreByStudent.get(p.student_id) ?? 0;
      if (p.best_score != null && Number(p.best_score) > current) {
        bestScoreByStudent.set(p.student_id, Number(p.best_score));
      }
    }

    const now = new Date();
    const atRiskCutoff = new Date(
      now.getTime() - INACTIVE_DAYS_THRESHOLD * 86400000,
    );

    const students = usersRows.map((u: any) => {
      const s = statsByStudent.get(u.id);
      const lastActivity = s?.last_activity_date
        ? new Date(s.last_activity_date)
        : null;
      const atRisk = !lastActivity || lastActivity < atRiskCutoff;
      return {
        student_id: u.id,
        full_name: u.full_name,
        email: u.email,
        institution_id: u.institution_id,
        department_id: u.department_id,
        role: u.role,
        avatar_no: u.avatar_no ?? 1,
        current_streak: s?.current_streak ?? 0,
        longest_streak: s?.longest_streak ?? 0,
        total_xp: s?.total_xp ?? 0,
        current_level: this.levelService.levelFromXp(s?.total_xp ?? 0),
        modules_completed: s?.modules_completed ?? 0,
        best_score: bestScoreByStudent.get(u.id) ?? null,
        last_activity_date: s?.last_activity_date ?? null,
        at_risk: !!atRisk,
      };
    });

    const activeCount = students.filter(
      (s: any) =>
        s.last_activity_date && new Date(s.last_activity_date) >= atRiskCutoff,
    ).length;
    const atRisk = students.filter((s: any) => s.at_risk);
    const totalXp = students.reduce((a: number, b: any) => a + b.total_xp, 0);
    const avgStreak = students.length
      ? Math.round(
          students.reduce((a: number, b: any) => a + b.current_streak, 0) /
            students.length,
        )
      : 0;
    const ranked = [...students].sort(
      (a: any, b: any) => b.total_xp - a.total_xp,
    );

    const toEntry = (s: any, index: number) => ({
      student_id: s.student_id,
      full_name: s.full_name,
      email: s.email,
      institution_id: s.institution_id,
      department_id: s.department_id,
      role: s.role,
      avatar: s.avatar_no,
      total_xp: s.total_xp,
      current_level: s.current_level,
      current_streak: s.current_streak,
      modules_completed: s.modules_completed,
      rank: index + 1,
    });

    return {
      classId: subjectShaped.id,
      className: subjectShaped.name,
      department: (subjectShaped.departments as any)?.name ?? null,
      total_students: students.length,
      active_students: activeCount,
      at_risk_students: atRisk.length,
      avg_xp: students.length ? Math.round(totalXp / students.length) : 0,
      avg_streak: avgStreak,
      top_student: ranked[0] ? toEntry(ranked[0], 0) : null,
      class_leaderboard: ranked.map(toEntry),
      at_risk: atRisk
        .sort((a: any, b: any) => a.total_xp - b.total_xp)
        .map((s: any) => ({
          student_id: s.student_id,
          full_name: s.full_name,
          last_activity_date: s.last_activity_date,
          current_streak: s.current_streak,
          total_xp: s.total_xp,
        })),
    };
  }

  private emptyClassOverview(subject: any) {
    return {
      classId: subject.id,
      className: subject.name,
      department: subject.departments?.name ?? null,
      total_students: 0,
      active_students: 0,
      at_risk_students: 0,
      avg_xp: 0,
      avg_streak: 0,
      top_student: null,
      class_leaderboard: [],
      at_risk: [],
    };
  }

  // ─── Daily challenge (read) ───────────────────────────────────────────────

  private async getTodaysDailyChallenge(
    studentId: string,
    institutionId?: string,
    tzOffsetMin = 0,
  ) {
    const today = this.localToday(tzOffsetMin ?? 0);

    const challenge = institutionId
      ? await this.db.maybeOne<any>(
          `select id, institution_id, challenge_date, title, description, xp_reward, coins_reward
             from prep.daily_challenges
            where challenge_date = $1::date
              and (institution_id = $2::uuid or institution_id is null)
            order by institution_id desc nulls last
            limit 1`,
          [today, institutionId],
        )
      : await this.db.maybeOne<any>(
          `select id, institution_id, challenge_date, title, description, xp_reward, coins_reward
             from prep.daily_challenges
            where challenge_date = $1::date and institution_id is null
            order by institution_id desc nulls last
            limit 1`,
          [today],
        );

    if (!challenge) return null;

    const claimed = await this.db.maybeOne<any>(
      `select id, claimed_at from prep.student_daily_challenges
        where student_id = $1::uuid and challenge_id = $2::uuid limit 1`,
      [studentId, challenge.id],
    );

    return {
      ...challenge,
      claimed: !!claimed,
      claimed_at: claimed?.claimed_at ?? null,
    };
  }

  // Helpers retained for callers that pass AuthUser rows directly.
  static assertTeacherLike(user: AuthUser) {
    if (!isTeacherUser(user) && !isInstitutionAdminUser(user)) {
      throw new BadRequestException('Teacher access required');
    }
  }
  static assertStudentLike(user: AuthUser) {
    if (!isStudentUser(user) && !isInstitutionAdminUser(user)) {
      throw new BadRequestException('Student access required');
    }
  }
}
