import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { CreateProblemDto } from '../dto/create-problem.dto';
import { UpdateProblemDto } from '../dto/update-problem.dto';
import { ReorderDto } from '../dto/reorder.dto';
import {
  CreateProblemExampleDto,
  CreateTestCaseDto,
  SetLanguageContentDto,
  CreateProblemHintDto,
  UpdateProblemExampleDto,
  UpdateTestCaseDto,
  UpdateProblemHintDto,
  CreateTagDto,
  UpdateTagDto,
} from '../dto/problem-content.dto';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

@Injectable()
export class DsaProblemService {
  private readonly logger = new Logger(DsaProblemService.name);

  constructor(private readonly db: DatabaseService) {}

  private async one(sql: string, params: unknown[] = []) {
    const row = await this.db.maybeOne<any>(sql, params);
    if (!row) throw new BadRequestException('Not found');
    return row;
  }

  private async updateReturning(
    table: string,
    id: string,
    updates: Record<string, any>,
  ) {
    const cols = Object.keys(updates).filter((c) => updates[c] !== undefined);
    if (!cols.length) {
      return this.one(`select * from prep.${table} where id = $1::uuid`, [id]);
    }
    const sets = cols.map((c, i) => `${c} = $${i + 2}`);
    const vals = cols.map((c) => updates[c]);
    try {
      return await this.one(
        `update prep.${table} set ${sets.join(', ')} where id = $1::uuid returning *`,
        [id, ...vals],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  private async nextSortOrder(table: string, fkCol: string, fkVal: string) {
    const last = await this.db.maybeOne<any>(
      `select sort_order from prep.${table} where ${fkCol} = $1::uuid order by sort_order desc limit 1`,
      [fkVal],
    );
    return Number(last?.sort_order ?? 0) + 1000;
  }

  // ─── Problems ─────────────────────────────────────────────────────────────

  async listProblems(levelId: string) {
    return this.db
      .query<any>(
        `select id, title, slug, short_description, difficulty, points,
                sort_order, is_active, is_published, created_at
           from prep.dsa_problems
          where level_id = $1::uuid and is_active = true
          order by sort_order asc`,
        [levelId],
      )
      .then((r) => r.rows);
  }

  async getProblem(problemId: string, includeSecrets = false) {
    const data = await this.db.maybeOne<any>(
      `select id, title, slug, level_id, short_description, problem_statement,
              input_format, output_format, constraints, explanation,
              difficulty, points, sort_order, is_active, is_published, created_at
         from prep.dsa_problems where id = $1::uuid limit 1`,
      [problemId],
    );
    if (!data) throw new NotFoundException('Problem not found');

    const [examples, hints] = await Promise.all([
      this.db
        .query<any>(
          `select id, input, expected_output, explanation, sort_order
             from prep.dsa_problem_examples
            where problem_id = $1::uuid order by sort_order asc`,
          [problemId],
        )
        .then((r) => r.rows),
      this.db
        .query<any>(
          `select id, title, content, sort_order, penalty_points, is_active
             from prep.dsa_problem_hints
            where problem_id = $1::uuid order by sort_order asc`,
          [problemId],
        )
        .then((r) => r.rows),
    ]);
    data.dsa_problem_examples = examples;
    data.dsa_problem_hints = hints;

    if (includeSecrets) {
      const [testCases, langContent, problemTags] = await Promise.all([
        this.db
          .query<any>(
            `select id, input, expected_output, is_hidden, sort_order, weight, is_active
               from prep.dsa_test_cases
              where problem_id = $1::uuid order by sort_order asc`,
            [problemId],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select id, language_id, starter_code, solution_code, language_hint, editor_template, points
               from prep.dsa_problem_language_content
              where problem_id = $1::uuid order by language_id asc`,
            [problemId],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select pt.tag_id, t.id, t.name, t.slug
               from prep.dsa_problem_tags pt
               join prep.dsa_tags t on t.id = pt.tag_id
              where pt.problem_id = $1::uuid`,
            [problemId],
          )
          .then((r) => r.rows),
      ]);

      data.test_cases = testCases;
      data.language_content = langContent;
      data.tags = problemTags.map((pt: any) => ({
        id: pt.id,
        name: pt.name,
        slug: pt.slug,
      }));
      return data;
    }

    return data;
  }

  async getProblemForSubmit(problemId: string) {
    const row = await this.db.maybeOne<any>(
      `select id, level_id, points, is_active, is_published
         from prep.dsa_problems where id = $1::uuid limit 1`,
      [problemId],
    );
    if (!row) throw new NotFoundException('Problem not found');
    return row;
  }

  async createProblem(dto: CreateProblemDto, createdBy: string) {
    const slug = dto.slug ?? slugify(dto.title);
    let sortOrder = dto.sort_order;
    if (sortOrder === undefined) {
      sortOrder = await this.nextSortOrder(
        'dsa_problems',
        'level_id',
        dto.level_id,
      );
    }
    try {
      return await this.one(
        `insert into prep.dsa_problems
           (level_id, title, slug, short_description, problem_statement,
            input_format, output_format, constraints, explanation,
            difficulty, points, sort_order, is_active, is_published, created_by)
         values ($1::uuid,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::uuid)
         returning *`,
        [
          dto.level_id,
          dto.title,
          slug,
          dto.short_description ?? null,
          dto.problem_statement,
          dto.input_format ?? null,
          dto.output_format ?? null,
          dto.constraints ?? null,
          dto.explanation ?? null,
          dto.difficulty ?? 'easy',
          dto.points ?? 10,
          sortOrder,
          dto.is_active ?? true,
          dto.is_published ?? false,
          createdBy,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async updateProblem(id: string, dto: UpdateProblemDto) {
    const updates: Record<string, any> = {
      ...(dto.title && { title: dto.title }),
      ...(dto.title && !dto.slug && { slug: slugify(dto.title) }),
      ...(dto.slug && { slug: dto.slug }),
      ...(dto.level_id && { level_id: dto.level_id }),
      ...(dto.short_description !== undefined && {
        short_description: dto.short_description,
      }),
      ...(dto.problem_statement && {
        problem_statement: dto.problem_statement,
      }),
      ...(dto.input_format !== undefined && { input_format: dto.input_format }),
      ...(dto.output_format !== undefined && {
        output_format: dto.output_format,
      }),
      ...(dto.constraints !== undefined && { constraints: dto.constraints }),
      ...(dto.explanation !== undefined && { explanation: dto.explanation }),
      ...(dto.difficulty && { difficulty: dto.difficulty }),
      ...(dto.points !== undefined && { points: dto.points }),
      ...(dto.sort_order !== undefined && { sort_order: dto.sort_order }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
      ...(dto.is_published !== undefined && { is_published: dto.is_published }),
      updated_at: new Date().toISOString(),
    };
    return this.updateReturning('dsa_problems', id, updates);
  }

  async publishProblem(id: string) {
    return this.updateReturning('dsa_problems', id, {
      is_published: true,
      updated_at: new Date().toISOString(),
    });
  }

  async setPublished(id: string, isPublished: boolean) {
    return this.updateReturning('dsa_problems', id, {
      is_published: isPublished,
      updated_at: new Date().toISOString(),
    });
  }

  async deleteProblem(id: string) {
    const problem = await this.db.maybeOne<any>(
      `select id, title from prep.dsa_problems where id = $1::uuid limit 1`,
      [id],
    );
    if (!problem) throw new NotFoundException('Problem not found');
    try {
      await this.db.query(`delete from prep.dsa_problems where id = $1::uuid`, [
        id,
      ]);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    return { success: true, message: `Deleted problem "${problem.title}"` };
  }

  async reorderProblems(dto: ReorderDto) {
    await Promise.all(
      dto.items.map((item) =>
        this.db.query(
          `update prep.dsa_problems set sort_order = $1, updated_at = now() where id = $2::uuid`,
          [item.sort_order, item.id],
        ),
      ),
    );
    return { reordered: dto.items.length };
  }

  // ─── Examples ─────────────────────────────────────────────────────────────

  async addExample(problemId: string, dto: CreateProblemExampleDto) {
    let sortOrder = dto.sort_order;
    if (sortOrder === undefined) {
      sortOrder = await this.nextSortOrder(
        'dsa_problem_examples',
        'problem_id',
        problemId,
      );
    }
    try {
      return await this.one(
        `insert into prep.dsa_problem_examples (problem_id, input, expected_output, explanation, sort_order)
         values ($1::uuid,$2,$3,$4,$5) returning *`,
        [
          problemId,
          dto.input ?? null,
          dto.expected_output,
          dto.explanation ?? null,
          sortOrder,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async updateExample(exampleId: string, dto: UpdateProblemExampleDto) {
    return this.updateReturning('dsa_problem_examples', exampleId, {
      ...(dto.input !== undefined && { input: dto.input }),
      ...(dto.expected_output !== undefined && {
        expected_output: dto.expected_output,
      }),
      ...(dto.explanation !== undefined && { explanation: dto.explanation }),
      ...(dto.sort_order !== undefined && { sort_order: dto.sort_order }),
    });
  }

  async deleteExample(exampleId: string) {
    await this.db.query(
      `delete from prep.dsa_problem_examples where id = $1::uuid`,
      [exampleId],
    );
    return { success: true, deleted_id: exampleId };
  }

  // ─── Test Cases ───────────────────────────────────────────────────────────

  async addTestCase(problemId: string, dto: CreateTestCaseDto) {
    let sortOrder = dto.sort_order;
    if (sortOrder === undefined) {
      sortOrder = await this.nextSortOrder(
        'dsa_test_cases',
        'problem_id',
        problemId,
      );
    }
    try {
      return await this.one(
        `insert into prep.dsa_test_cases (problem_id, input, expected_output, is_hidden, sort_order, weight, is_active)
         values ($1::uuid,$2,$3,$4,$5,$6,$7) returning *`,
        [
          problemId,
          dto.input ?? '',
          dto.expected_output,
          dto.is_hidden ?? true,
          sortOrder,
          dto.weight ?? 1,
          dto.is_active ?? true,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async updateTestCase(testCaseId: string, dto: UpdateTestCaseDto) {
    return this.updateReturning('dsa_test_cases', testCaseId, {
      ...(dto.input !== undefined && { input: dto.input }),
      ...(dto.expected_output !== undefined && {
        expected_output: dto.expected_output,
      }),
      ...(dto.is_hidden !== undefined && { is_hidden: dto.is_hidden }),
      ...(dto.sort_order !== undefined && { sort_order: dto.sort_order }),
      ...(dto.weight !== undefined && { weight: dto.weight }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
    });
  }

  async deleteTestCase(testCaseId: string) {
    await this.db.query(`delete from prep.dsa_test_cases where id = $1::uuid`, [
      testCaseId,
    ]);
    return { success: true, deleted_id: testCaseId };
  }

  async getPublicTestCases(problemId: string) {
    return this.db
      .query<any>(
        `select id, input, expected_output, sort_order
           from prep.dsa_test_cases
          where problem_id = $1::uuid and is_hidden = false and is_active = true
          order by sort_order asc`,
        [problemId],
      )
      .then((r) => r.rows);
  }

  async getAllTestCases(problemId: string) {
    return this.db
      .query<any>(
        `select id, input, expected_output, weight, is_hidden, sort_order
           from prep.dsa_test_cases
          where problem_id = $1::uuid and is_active = true
          order by sort_order asc`,
        [problemId],
      )
      .then((r) => r.rows);
  }

  // ─── Language Content ─────────────────────────────────────────────────────

  async setLanguageContent(problemId: string, dto: SetLanguageContentDto) {
    const existing = await this.db.maybeOne<any>(
      `select id from prep.dsa_problem_language_content
        where problem_id = $1::uuid and language_id = $2::uuid limit 1`,
      [problemId, dto.language_id],
    );

    const payload: Record<string, any> = {
      problem_id: problemId,
      language_id: dto.language_id,
    };
    if (dto.starter_code !== undefined) payload.starter_code = dto.starter_code;
    if (dto.solution_code !== undefined) payload.solution_code = dto.solution_code;
    if (dto.language_hint !== undefined) payload.language_hint = dto.language_hint;
    if (dto.editor_template !== undefined)
      payload.editor_template = dto.editor_template;
    if (dto.points !== undefined) payload.points = dto.points;

    if (existing) {
      const { problem_id: _p, language_id: _l, ...rest } = payload;
      return this.updateReturning(
        'dsa_problem_language_content',
        existing.id,
        rest,
      );
    }

    try {
      return await this.one(
        `insert into prep.dsa_problem_language_content
           (problem_id, language_id, starter_code, solution_code, language_hint, editor_template, points)
         values ($1::uuid,$2::uuid,$3,$4,$5,$6,$7) returning *`,
        [
          problemId,
          dto.language_id,
          dto.starter_code ?? null,
          dto.solution_code ?? null,
          dto.language_hint ?? null,
          dto.editor_template ?? null,
          dto.points ?? null,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async getLanguageContent(problemId: string, languageId: string) {
    const data = await this.db.maybeOne<any>(
      `select id, starter_code, language_hint, editor_template, points
         from prep.dsa_problem_language_content
        where problem_id = $1::uuid and language_id = $2::uuid limit 1`,
      [problemId, languageId],
    );
    return (
      data ?? {
        starter_code: null,
        language_hint: null,
        editor_template: null,
        points: null,
      }
    );
  }

  async getLanguagePoints(problemId: string, languageId: string) {
    const data = await this.db.maybeOne<any>(
      `select points from prep.dsa_problem_language_content
        where problem_id = $1::uuid and language_id = $2::uuid limit 1`,
      [problemId, languageId],
    );
    return data?.points ?? null;
  }

  // ─── Hints ────────────────────────────────────────────────────────────────

  async addHint(problemId: string, dto: CreateProblemHintDto) {
    let sortOrder = dto.sort_order;
    if (sortOrder === undefined) {
      sortOrder = await this.nextSortOrder(
        'dsa_problem_hints',
        'problem_id',
        problemId,
      );
    }
    try {
      return await this.one(
        `insert into prep.dsa_problem_hints (problem_id, title, content, sort_order, penalty_points, is_active)
         values ($1::uuid,$2,$3,$4,$5,$6) returning *`,
        [
          problemId,
          dto.title,
          dto.content,
          sortOrder,
          dto.penalty_points ?? 0,
          dto.is_active ?? true,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async updateHint(hintId: string, dto: UpdateProblemHintDto) {
    return this.updateReturning('dsa_problem_hints', hintId, {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.content !== undefined && { content: dto.content }),
      ...(dto.sort_order !== undefined && { sort_order: dto.sort_order }),
      ...(dto.penalty_points !== undefined && {
        penalty_points: dto.penalty_points,
      }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
    });
  }

  async deleteHint(hintId: string) {
    await this.db.query(`delete from prep.dsa_problem_hints where id = $1::uuid`, [
      hintId,
    ]);
    return { success: true, deleted_id: hintId };
  }

  // ─── Tags ─────────────────────────────────────────────────────────────────

  async addTag(problemId: string, tagId: string) {
    try {
      return await this.one(
        `insert into prep.dsa_problem_tags (problem_id, tag_id)
         values ($1::uuid,$2::uuid)
         on conflict (problem_id, tag_id) do update set tag_id = excluded.tag_id
         returning *`,
        [problemId, tagId],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async removeTag(problemId: string, tagId: string) {
    await this.db.query(
      `delete from prep.dsa_problem_tags where problem_id = $1::uuid and tag_id = $2::uuid`,
      [problemId, tagId],
    );
    return { success: true, removed_tag_id: tagId };
  }

  async createTag(dto: CreateTagDto) {
    const slug = dto.slug ?? slugify(dto.name);
    try {
      return await this.one(
        `insert into prep.dsa_tags (name, slug) values ($1,$2) returning *`,
        [dto.name, slug],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async updateTag(tagId: string, dto: UpdateTagDto) {
    const updates: Record<string, any> = {};
    if (dto.name !== undefined) {
      updates.name = dto.name;
      updates.slug = dto.slug ?? slugify(dto.name);
    }
    if (dto.slug !== undefined) updates.slug = dto.slug;
    return this.updateReturning('dsa_tags', tagId, updates);
  }

  async deleteTag(tagId: string) {
    await this.db.query(`delete from prep.dsa_tags where id = $1::uuid`, [
      tagId,
    ]);
    return { success: true, deleted_id: tagId };
  }

  async listTags() {
    return this.db
      .query<any>(`select * from prep.dsa_tags order by name asc`)
      .then((r) => r.rows);
  }
}
