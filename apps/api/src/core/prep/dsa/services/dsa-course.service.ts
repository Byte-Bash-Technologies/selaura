import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { CreateChapterDto } from '../dto/create-chapter.dto';
import { UpdateChapterDto } from '../dto/update-chapter.dto';
import { CreateLevelDto } from '../dto/create-level.dto';
import { UpdateLevelDto } from '../dto/update-level.dto';
import { ReorderDto } from '../dto/reorder.dto';
import {
  CreateCourseDto,
  CreateLanguageDto,
  UpdateCourseDto,
  UpdateLanguageDto,
} from '../dto/course-language.dto';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

@Injectable()
export class DsaCourseService {
  private readonly logger = new Logger(DsaCourseService.name);

  constructor(private readonly db: DatabaseService) {}

  private async one(sql: string, params: unknown[] = []) {
    const row = await this.db.maybeOne<any>(sql, params);
    if (!row) throw new BadRequestException('Not found');
    return row;
  }

  private buildUpdate(
    allowed: Record<string, any>,
  ): { cols: string[]; vals: unknown[] } {
    const cols = Object.keys(allowed);
    return { cols, vals: cols.map((c) => allowed[c]) };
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
    const vals = cols.map((c) => {
      const v = updates[c];
      return v !== null && typeof v === 'object' ? JSON.stringify(v) : v;
    });
    try {
      return await this.one(
        `update prep.${table} set ${sets.join(', ')} where id = $1::uuid returning *`,
        [id, ...vals],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  // ─── Courses ──────────────────────────────────────────────────────────────

  async listCourses() {
    return this.db
      .query<any>(
        `select * from prep.dsa_courses where is_active = true order by created_at asc`,
      )
      .then((r) => r.rows);
  }

  async listLanguages() {
    return this.db
      .query<any>(
        `select * from prep.dsa_languages where is_active = true order by name asc`,
      )
      .then((r) => r.rows);
  }

  async listLanguagesAdmin() {
    return this.db
      .query<any>(`select * from prep.dsa_languages order by name asc`)
      .then((r) => r.rows);
  }

  async createLanguage(dto: CreateLanguageDto) {
    const slug = dto.slug ?? slugify(dto.name);
    try {
      return await this.one(
        `insert into prep.dsa_languages (name, slug, version, execution_language, is_active)
         values ($1,$2,$3,$4,$5) returning *`,
        [
          dto.name,
          slug,
          dto.version ?? null,
          dto.execution_language ?? null,
          dto.is_active ?? true,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async updateLanguage(id: string, dto: UpdateLanguageDto) {
    const updates: Record<string, any> = {
      ...(dto.name && { name: dto.name }),
      ...(dto.name && !dto.slug && { slug: slugify(dto.name) }),
      ...(dto.slug && { slug: dto.slug }),
      ...(dto.version !== undefined && { version: dto.version }),
      ...(dto.execution_language !== undefined && {
        execution_language: dto.execution_language,
      }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
    };
    return this.updateReturning('dsa_languages', id, updates);
  }

  async listCoursesAdmin() {
    return this.db
      .query<any>(
        `select * from prep.dsa_courses order by created_at asc`,
      )
      .then((r) => r.rows);
  }

  async listCourseLanguages(courseId: string) {
    return this.db
      .query<any>(
        `select cl.language_id, cl.is_default,
                l.id as lang_id, l.name as lang_name, l.slug as lang_slug,
                l.version as lang_version,
                l.execution_language as lang_execution_language,
                l.is_active as lang_is_active,
                l.created_at as lang_created_at,
                l.updated_at as lang_updated_at,
                c.title as course_title
           from prep.dsa_course_languages cl
           left join prep.dsa_languages l on l.id = cl.language_id
           left join prep.dsa_courses c on c.id = cl.course_id
          where cl.course_id = $1::uuid`,
        [courseId],
      )
      .then((r) =>
        r.rows.map((row: any) => ({
          language_id: row.language_id,
          is_default: row.is_default,
          dsa_languages: row.lang_id
            ? {
                id: row.lang_id,
                name: row.lang_name,
                slug: row.lang_slug,
                version: row.lang_version,
                execution_language: row.lang_execution_language,
                is_active: row.lang_is_active,
                created_at: row.lang_created_at,
                updated_at: row.lang_updated_at,
              }
            : null,
          dsa_courses: row.course_title ? { title: row.course_title } : null,
        })),
      );
  }

  async createCourse(dto: CreateCourseDto) {
    const slug = dto.slug ?? slugify(dto.title);
    let data: any;
    try {
      data = await this.one(
        `insert into prep.dsa_courses (title, slug, description, is_active)
         values ($1,$2,$3,$4) returning *`,
        [dto.title, slug, dto.description ?? null, dto.is_active ?? true],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    if (dto.language_ids?.length) {
      for (const language_id of dto.language_ids) {
        await this.db.query(
          `insert into prep.dsa_course_languages (course_id, language_id)
           values ($1::uuid,$2::uuid)
           on conflict (course_id, language_id) do nothing`,
          [data.id, language_id],
        );
      }
    }
    return data;
  }

  async updateCourse(id: string, dto: UpdateCourseDto) {
    const updates: Record<string, any> = {
      ...(dto.title && { title: dto.title }),
      ...(dto.title && !dto.slug && { slug: slugify(dto.title) }),
      ...(dto.slug && { slug: dto.slug }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
      updated_at: new Date().toISOString(),
    };
    const data = await this.updateReturning('dsa_courses', id, updates);

    if (dto.language_ids) {
      await this.db.query(
        `delete from prep.dsa_course_languages where course_id = $1::uuid`,
        [id],
      );
      for (const language_id of dto.language_ids) {
        await this.db.query(
          `insert into prep.dsa_course_languages (course_id, language_id)
           values ($1::uuid,$2::uuid)
           on conflict (course_id, language_id) do nothing`,
          [id, language_id],
        );
      }
    }
    return data;
  }

  async listCurriculumAdmin() {
    const [courses, chapters, levels, problems, courseLanguages] =
      await Promise.all([
        this.db
          .query<any>(
            `select * from prep.dsa_courses order by created_at asc`,
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select * from prep.dsa_chapters order by sort_order asc`,
          )
          .then((r) => r.rows),
        this.db
          .query<any>(`select * from prep.dsa_levels order by sort_order asc`)
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select id, title, slug, short_description, difficulty, points, sort_order, is_active, is_published, level_id, created_at
               from prep.dsa_problems order by sort_order asc`,
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select course_id, language_id from prep.dsa_course_languages`,
          )
          .then((r) => r.rows),
      ]);

    return (courses ?? []).map((course: any) => ({
      ...course,
      language_ids: (courseLanguages ?? [])
        .filter((cl: any) => cl.course_id === course.id)
        .map((cl: any) => cl.language_id),
      chapters: (chapters ?? [])
        .filter((ch: any) => ch.course_id === course.id)
        .map((ch: any) => ({
          ...ch,
          levels: (levels ?? [])
            .filter((lvl: any) => lvl.chapter_id === ch.id)
            .map((lvl: any) => ({
              ...lvl,
              problems: (problems ?? []).filter(
                (p: any) => p.level_id === lvl.id,
              ),
            })),
        })),
    }));
  }

  // ─── Chapters ─────────────────────────────────────────────────────────────

  async listChapters(courseId: string) {
    return this.db
      .query<any>(
        `select * from prep.dsa_chapters
          where course_id = $1::uuid and is_active = true
          order by sort_order asc`,
        [courseId],
      )
      .then((r) => r.rows);
  }

  async getChapter(chapterId: string) {
    const row = await this.db.maybeOne<any>(
      `select * from prep.dsa_chapters where id = $1::uuid limit 1`,
      [chapterId],
    );
    if (!row) throw new NotFoundException('Chapter not found');
    return row;
  }

  async createChapter(dto: CreateChapterDto) {
    const slug = dto.slug ?? slugify(dto.title);
    let sortOrder = dto.sort_order;
    if (sortOrder === undefined) {
      const last = await this.db.maybeOne<any>(
        `select sort_order from prep.dsa_chapters
          where course_id = $1::uuid order by sort_order desc limit 1`,
        [dto.course_id],
      );
      sortOrder = Number(last?.sort_order ?? 0) + 1000;
    }
    try {
      return await this.one(
        `insert into prep.dsa_chapters (course_id, title, slug, description, sort_order, is_active)
         values ($1::uuid,$2,$3,$4,$5,$6) returning *`,
        [
          dto.course_id,
          dto.title,
          slug,
          dto.description ?? null,
          sortOrder,
          dto.is_active ?? true,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async updateChapter(id: string, dto: UpdateChapterDto) {
    const updates: Record<string, any> = {
      ...(dto.title && { title: dto.title }),
      ...(dto.title && !dto.slug && { slug: slugify(dto.title) }),
      ...(dto.slug && { slug: dto.slug }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.sort_order !== undefined && { sort_order: dto.sort_order }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
      updated_at: new Date().toISOString(),
    };
    return this.updateReturning('dsa_chapters', id, updates);
  }

  async reorderChapters(dto: ReorderDto) {
    await Promise.all(
      dto.items.map((item) =>
        this.db.query(
          `update prep.dsa_chapters set sort_order = $1, updated_at = now() where id = $2::uuid`,
          [item.sort_order, item.id],
        ),
      ),
    );
    return { reordered: dto.items.length };
  }

  // ─── Levels ───────────────────────────────────────────────────────────────

  async listLevels(chapterId: string) {
    return this.db
      .query<any>(
        `select * from prep.dsa_levels
          where chapter_id = $1::uuid and is_active = true
          order by sort_order asc`,
        [chapterId],
      )
      .then((r) => r.rows);
  }

  async getLevel(levelId: string) {
    const row = await this.db.maybeOne<any>(
      `select * from prep.dsa_levels where id = $1::uuid limit 1`,
      [levelId],
    );
    if (!row) throw new NotFoundException('Level not found');
    return row;
  }

  async createLevel(dto: CreateLevelDto) {
    let sortOrder = dto.sort_order;
    if (sortOrder === undefined) {
      const last = await this.db.maybeOne<any>(
        `select sort_order from prep.dsa_levels
          where chapter_id = $1::uuid order by sort_order desc limit 1`,
        [dto.chapter_id],
      );
      sortOrder = Number(last?.sort_order ?? 0) + 1000;
    }
    try {
      return await this.one(
        `insert into prep.dsa_levels (chapter_id, title, description, difficulty, sort_order, is_active)
         values ($1::uuid,$2,$3,$4,$5,$6) returning *`,
        [
          dto.chapter_id,
          dto.title,
          dto.description ?? null,
          dto.difficulty ?? 'beginner',
          sortOrder,
          dto.is_active ?? true,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  async updateLevel(id: string, dto: UpdateLevelDto) {
    const updates: Record<string, any> = {
      ...(dto.title && { title: dto.title }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.difficulty && { difficulty: dto.difficulty }),
      ...(dto.sort_order !== undefined && { sort_order: dto.sort_order }),
      ...(dto.is_active !== undefined && { is_active: dto.is_active }),
      updated_at: new Date().toISOString(),
    };
    return this.updateReturning('dsa_levels', id, updates);
  }

  async reorderLevels(dto: ReorderDto) {
    await Promise.all(
      dto.items.map((item) =>
        this.db.query(
          `update prep.dsa_levels set sort_order = $1, updated_at = now() where id = $2::uuid`,
          [item.sort_order, item.id],
        ),
      ),
    );
    return { reordered: dto.items.length };
  }
}
