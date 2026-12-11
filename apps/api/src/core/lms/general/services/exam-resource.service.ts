import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { ClassBridgeService } from './class-bridge.service';
import { CreateExamResourceDto } from '../dto/exam-mode.dto';

@Injectable()
export class ExamResourceService {
  constructor(private readonly db: DatabaseService, private readonly classBridge: ClassBridgeService) {}

  private async verifyTeacherForSpace(userId: string, examSpaceId: string, msg: string) {
    const examSpace = await this.db.maybeOne<any>(`select class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    try { await this.classBridge.verifyTeacherByClassId(userId, examSpace.class_id); }
    catch { throw new BadRequestException(msg); }
    return examSpace;
  }

  async createExamResource(userId: string, dto: CreateExamResourceDto) {
    const { exam_space_id, title, description, file_url, type, attachments } = dto as any;
    let finalFileUrl = file_url || '';
    let finalType = type || 'unknown';
    if (attachments?.length) { finalFileUrl = JSON.stringify(attachments); finalType = 'multiple'; }
    await this.verifyTeacherForSpace(userId, exam_space_id, 'Not authorized to add resources to this exam space');
    const att0 = attachments?.[0];
    return this.db.one(
      `insert into lms.exam_resources (exam_space_id,title,description,file_url,type,uploaded_by,file_name,storage_path,mime_type,file_size)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
      [exam_space_id, title, description ?? null, finalFileUrl, finalType, userId,
       att0?.file_name ?? (dto as any).file_name ?? null, att0?.storage_path ?? (dto as any).storage_path ?? null,
       att0?.mime_type ?? att0?.file_type ?? (dto as any).mime_type ?? null, att0?.file_size ?? (dto as any).file_size ?? null]);
  }

  async getExamResources(examSpaceId: string) {
    return (await this.db.query(`select * from lms.exam_resources where exam_space_id = $1 order by created_at desc`, [examSpaceId])).rows;
  }

  async getExamResourcesByType(examSpaceId: string, type: string) {
    return (await this.db.query(`select * from lms.exam_resources where exam_space_id = $1 and type = $2 order by created_at desc`, [examSpaceId, type])).rows;
  }

  async deleteExamResource(userId: string, resourceId: string) {
    const resource = await this.db.maybeOne<any>(`select exam_space_id, uploaded_by from lms.exam_resources where id = $1`, [resourceId]);
    if (!resource) throw new NotFoundException('Resource not found');
    await this.verifyTeacherForSpace(userId, resource.exam_space_id, 'Not authorized to delete this resource');
    await this.db.query(`delete from lms.exam_resources where id = $1`, [resourceId]);
    return { success: true };
  }

  async updateExamResource(userId: string, resourceId: string, title?: string, description?: string) {
    const resource = await this.db.maybeOne<any>(`select exam_space_id from lms.exam_resources where id = $1`, [resourceId]);
    if (!resource) throw new NotFoundException('Resource not found');
    await this.verifyTeacherForSpace(userId, resource.exam_space_id, 'Not authorized to update this resource');
    const sets: string[] = []; const vals: any[] = []; let i = 1;
    if (title) { sets.push(`title = $${i++}`); vals.push(title); }
    if (description) { sets.push(`description = $${i++}`); vals.push(description); }
    if (!sets.length) return resource;
    vals.push(resourceId);
    return this.db.one(`update lms.exam_resources set ${sets.join(', ')}, updated_at = now() where id = $${i} returning *`, vals);
  }

  async getReferencedAssignmentsAndAssessments(examSpaceId: string) {
    const examSpace = await this.db.maybeOne<any>(`select class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    // Legacy queried assignments.class_id / assessments via exam_topics!inner join which has no
    // FK from assignments to exam_topics in target; approximate via source_id on exam_topics
    // plus subject/class scoping (assignments.subject_id = class, assessments.subject_id = class).
    const assignments = (await this.db.query(
      `select a.id, a.title, a.description from lms.assignments a
        where a.deleted_at is null and a.subject_id = $1
          and exists (select 1 from lms.exam_topics t where t.exam_space_id = $2 and t.source_id = a.id)`,
      [examSpace.class_id, examSpaceId])).rows;
    let assessments: any[] = [];
    try {
      assessments = (await this.db.query(
        `select a.id, a.topic_name as title, a.summary as description from lms.assessments a
          where a.subject_id = $1
            and exists (select 1 from lms.exam_topics t where t.exam_space_id = $2 and t.source_id = a.id)`,
        [examSpace.class_id, examSpaceId])).rows;
    } catch { assessments = []; }
    return { assignments, assessments };
  }
}
