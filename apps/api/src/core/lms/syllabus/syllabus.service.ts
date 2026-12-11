import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  assertTeacher,
  institutionIdOf,
} from '../../../common/utils/legacy-role';
import { AiService } from '../ai/ai.service';

@Injectable()
export class SyllabusService {
  private readonly logger = new Logger(SyllabusService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly ai: AiService,
  ) {}

  async uploadAndParse(
    user: AuthUser,
    subjectId: string,
    rawContent: string,
    fileUrl?: string,
  ) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);

    // Insert with status 'processing' — non-blocking for client
    const syllabus = await this.db.one<any>(
      `insert into lms.syllabuses
         (teacher_id, institution_id, subject_id, raw_content, file_url, status)
       values ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'processing')
       returning *`,
      [user.id, institutionId, subjectId, rawContent, fileUrl ?? null],
    );

    // Fire-and-forget async AI processing
    void this.processSyllabusAsync(syllabus.id, rawContent);

    return { id: syllabus.id, status: 'processing' };
  }

  async uploadAndParseSync(
    user: AuthUser,
    subjectId: string,
    rawContent: string,
    fileUrl?: string,
  ) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);

    const syllabus = await this.db.one<any>(
      `insert into lms.syllabuses
         (teacher_id, institution_id, subject_id, raw_content, file_url, status)
       values ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'processing')
       returning *`,
      [user.id, institutionId, subjectId, rawContent, fileUrl ?? null],
    );

    try {
      const parsed = await this.ai.parseSyllabus(rawContent);
      const updated = await this.db.one<any>(
        `update lms.syllabuses
            set ai_parsed = $1::jsonb, status = 'parsed'
          where id = $2::uuid
          returning *`,
        [JSON.stringify(parsed), syllabus.id],
      );
      return updated;
    } catch (err) {
      await this.db.query(
        `update lms.syllabuses set status = 'error' where id = $1::uuid`,
        [syllabus.id],
      );
      throw err;
    }
  }

  private async processSyllabusAsync(syllabusId: string, rawContent: string) {
    try {
      const parsed = await this.ai.parseSyllabus(rawContent);
      await this.db.query(
        `update lms.syllabuses
            set ai_parsed = $1::jsonb, status = 'parsed'
          where id = $2::uuid`,
        [JSON.stringify(parsed), syllabusId],
      );
    } catch (err: any) {
      this.logger.warn(
        `processSyllabusAsync failed for ${syllabusId}: ${err?.message ?? err}`,
      );
      await this.db.query(
        `update lms.syllabuses set status = 'error' where id = $1::uuid`,
        [syllabusId],
      );
    }
  }

  async getForTeacher(user: AuthUser, subjectId: string) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);

    const data = await this.db.maybeOne<any>(
      `select * from lms.syllabuses
        where teacher_id = $1::uuid and subject_id = $2::uuid
          and institution_id = $3::uuid
        order by created_at desc
        limit 1`,
      [user.id, subjectId, institutionId],
    );

    if (!data) throw new NotFoundException('Syllabus not found');
    return data;
  }

  async getById(user: AuthUser, syllabusId: string) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);

    const data = await this.db.maybeOne<any>(
      `select * from lms.syllabuses
        where id = $1::uuid and institution_id = $2::uuid
        limit 1`,
      [syllabusId, institutionId],
    );

    if (!data) throw new NotFoundException('Syllabus not found');
    return data;
  }

  async markTopicCovered(
    user: AuthUser,
    syllabusId: string,
    unitId: string,
    topicId: string,
  ) {
    assertTeacher(user);
    const institutionId = institutionIdOf(user);

    const syllabus = await this.db.maybeOne<any>(
      `select ai_parsed from lms.syllabuses
        where id = $1::uuid and teacher_id = $2::uuid
          and institution_id = $3::uuid
        limit 1`,
      [syllabusId, user.id, institutionId],
    );

    if (!syllabus)
      throw new NotFoundException('Syllabus not found or access denied');

    const parsed = syllabus.ai_parsed ?? { units: [] };
    parsed.units = (parsed.units ?? []).map((unit: any) => {
      if (unit.id !== unitId) return unit;
      return {
        ...unit,
        topics: (unit.topics ?? []).map((topic: any) =>
          topic.id === topicId ? { ...topic, covered: true } : topic,
        ),
      };
    });

    await this.db.query(
      `update lms.syllabuses set ai_parsed = $1::jsonb where id = $2::uuid`,
      [JSON.stringify(parsed), syllabusId],
    );

    return parsed;
  }
}
