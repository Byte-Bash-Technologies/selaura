import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { ClassBridgeService } from './class-bridge.service';
import { CreateExamSpaceDto, UpdateExamSpaceDto } from '../dto/exam-mode.dto';

@Injectable()
export class ExamSpaceService {
  constructor(private readonly db: DatabaseService, private readonly classBridge: ClassBridgeService) {}

  async createExamSpace(userId: string, dto: CreateExamSpaceDto) {
    const { class_id, title, description, exam_date } = dto;
    let classId: string;
    try { classId = await this.classBridge.getClassId(class_id); }
    catch { throw new BadRequestException('Subject not found or no teacher assigned'); }
    try { await this.classBridge.verifyTeacherByClassId(userId, classId); }
    catch (e) { throw new BadRequestException((e as Error).message); }
    try {
      return await this.db.one(
        `insert into lms.exam_spaces (class_id,title,description,exam_date,created_by) values ($1,$2,$3,$4,$5) returning *`,
        [classId, title, description ?? null, exam_date, userId]);
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async getExamSpacesByClass(subjectId: string) {
    let classId: string;
    try { classId = await this.classBridge.getClassId(subjectId); } catch { return []; }
    return (await this.db.query(
      `select * from lms.exam_spaces where class_id = $1 order by created_at desc`, [classId])).rows;
  }

  async getExamSpaceDetail(examSpaceId: string) {
    const examSpace = await this.db.maybeOne<any>(`select * from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    const topics = (await this.db.query(`select * from lms.exam_topics where exam_space_id = $1`, [examSpaceId])).rows;
    const resources = (await this.db.query(`select * from lms.exam_resources where exam_space_id = $1`, [examSpaceId])).rows;
    return { ...examSpace, exam_topics: topics, exam_resources: resources };
  }

  async updateExamSpace(userId: string, examSpaceId: string, dto: UpdateExamSpaceDto) {
    const examSpace = await this.db.maybeOne<any>(`select created_by, class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    try { await this.classBridge.verifyTeacherByClassId(userId, examSpace.class_id); }
    catch (e) { throw new BadRequestException((e as Error).message); }
    const sets: string[] = []; const vals: any[] = []; let i = 1;
    for (const [col, key] of [['title','title'],['description','description'],['exam_date','exam_date'],['is_archived','is_archived']] as const) {
      if ((dto as any)[key] !== undefined) { sets.push(`${col} = $${i++}`); vals.push((dto as any)[key]); }
    }
    if (!sets.length) return this.getExamSpaceDetail(examSpaceId).then((r:any)=>r);
    vals.push(examSpaceId);
    try {
      return await this.db.one(`update lms.exam_spaces set ${sets.join(', ')}, updated_at = now() where id = $${i} returning *`, vals);
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async deleteExamSpace(userId: string, examSpaceId: string) {
    const examSpace = await this.db.maybeOne<any>(`select class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    try { await this.classBridge.verifyTeacherByClassId(userId, examSpace.class_id); }
    catch (e) { throw new BadRequestException((e as Error).message); }
    // FK cascades in target schema are not assumed; delete children first (best-effort order mirrors legacy).
    await this.db.query(`delete from lms.exam_topic_attachments where exam_topic_id in (select id from lms.exam_topics where exam_space_id = $1)`, [examSpaceId]).catch(()=>undefined);
    await this.db.query(`delete from lms.exam_topic_weightage where exam_topic_id in (select id from lms.exam_topics where exam_space_id = $1)`, [examSpaceId]).catch(()=>undefined);
    await this.db.query(`delete from lms.student_exam_progress where exam_space_id = $1`, [examSpaceId]).catch(()=>undefined);
    await this.db.query(`delete from lms.exam_topics where exam_space_id = $1`, [examSpaceId]).catch(()=>undefined);
    await this.db.query(`delete from lms.exam_resources where exam_space_id = $1`, [examSpaceId]).catch(()=>undefined);
    await this.db.query(`delete from lms.exam_spaces where id = $1`, [examSpaceId]);
    return { success: true };
  }

  async archiveExamSpace(userId: string, examSpaceId: string) { return this.updateExamSpace(userId, examSpaceId, { is_archived: true }); }
  async unarchiveExamSpace(userId: string, examSpaceId: string) { return this.updateExamSpace(userId, examSpaceId, { is_archived: false }); }

  async getArchivedExamSpaces(subjectId: string) {
    return (await this.db.query(
      `select * from lms.exam_spaces where class_id = $1 and is_archived = true order by created_at desc`, [subjectId])).rows;
  }
}
