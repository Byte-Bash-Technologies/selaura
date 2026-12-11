import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';

/**
 * Resolves class/subject ids to the canonical `lms.subjects.id`.
 *
 * `subjects` is the single class table: a class IS a subject. The only
 * compatibility case left is a legacy `teacher_subjects.id` in an old URL,
 * which is translated to its subject id.
 */
@Injectable()
export class ClassBridgeService {
  constructor(private readonly db: DatabaseService) {}

  private async resolveSubjectId(id: string): Promise<string> {
    const subject = await this.db.maybeOne<{ id: string }>(
      `select id from lms.subjects where id = $1::uuid`,
      [id],
    ).catch(() => null);
    if (subject) return subject.id;

    const ts = await this.db.maybeOne<{ subject_id: string }>(
      `select subject_id from lms.teacher_subjects where id = $1::uuid`,
      [id],
    ).catch(() => null);
    if (ts?.subject_id) return ts.subject_id;

    throw new Error(`Cannot resolve subject for id: ${id}`);
  }

  async getClassId(inputId: string): Promise<string> {
    return this.resolveSubjectId(inputId);
  }

  async getSubjectId(classId: string): Promise<string> {
    return this.resolveSubjectId(classId);
  }

  async verifyTeacherByClassId(userId: string, classId: string): Promise<void> {
    const subjectId = await this.resolveSubjectId(classId);

    const subject = await this.db.maybeOne<{ primary_teacher_account_id: string | null }>(
      `select primary_teacher_account_id from lms.subjects where id = $1`,
      [subjectId],
    );
    if (!subject) throw new Error('Class not found');
    if (subject.primary_teacher_account_id === userId) return;

    const ts = await this.db.maybeOne(
      `select id from lms.teacher_subjects
        where subject_id = $1 and teacher_account_id = $2`,
      [subjectId, userId],
    );
    if (!ts) throw new Error('Not authorized for this class');
  }
}
