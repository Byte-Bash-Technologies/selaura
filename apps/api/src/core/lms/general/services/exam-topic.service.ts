import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { CreateExamTopicDto, UpdateExamTopicDto, ExamTopicSource } from '../dto/exam-mode.dto';
import { ClassBridgeService } from './class-bridge.service';

@Injectable()
export class ExamTopicService {
  private readonly logger = new Logger(ExamTopicService.name);
  constructor(private readonly db: DatabaseService, private readonly classBridge: ClassBridgeService) {}

  private async verifyTeacherForSpace(userId: string, examSpaceId: string, msg: string) {
    const examSpace = await this.db.maybeOne<any>(`select class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    try { await this.classBridge.verifyTeacherByClassId(userId, examSpace.class_id); }
    catch { throw new BadRequestException(msg); }
    return examSpace;
  }

  private async withAttachments(topic: any) {
    if (!topic) return topic;
    const atts = (await this.db.query(`select * from lms.exam_topic_attachments where exam_topic_id = $1`, [topic.id])).rows;
    return { ...topic, exam_topic_attachments: atts };
  }

  async createExamTopic(userId: string, dto: CreateExamTopicDto) {
    const { exam_space_id, title, description, source_type, source_id, is_manual, attachments } = dto;
    const examSpaceId = exam_space_id!;
    await this.verifyTeacherForSpace(userId, examSpaceId, 'Not authorized to add topics to this exam space');
    if (!is_manual && source_id) await this.verifySource(source_type, source_id);

    const topic = await this.db.one<any>(
      `insert into lms.exam_topics (exam_space_id,title,description,source_type,source_id,is_manual,created_by)
       values ($1,$2,$3,$4,$5,$6,$7) returning *`,
      [examSpaceId, title, description ?? null, source_type || null, source_id || null, is_manual || false, userId]);

    if (attachments?.length) {
      try {
        for (const att of attachments) {
          await this.db.query(
            `insert into lms.exam_topic_attachments (exam_topic_id,file_url,file_name,file_type,file_size,uploaded_by)
             values ($1,$2,$3,$4,$5,$6)`,
            [topic.id, att.file_url, att.file_name, att.file_type || null, att.file_size || 0, userId]);
        }
      } catch (e) { this.logger.error('Failed to attach files', e as Error); }
    }
    return this.withAttachments(topic);
  }

  private async topicWithRelations(whereExamSpace: string, params: any[], weightageCols = '*') {
    const topics = (await this.db.query(
      `select t.*,
              coalesce((select jsonb_agg(to_jsonb(w)) from lms.exam_topic_weightage w where w.exam_topic_id = t.id), '[]'::jsonb) as exam_topic_weightage,
              coalesce((select jsonb_agg(to_jsonb(a)) from lms.exam_topic_attachments a where a.exam_topic_id = t.id), '[]'::jsonb) as exam_topic_attachments,
              (select count(*)::int from lms.student_exam_progress p where p.exam_topic_id = t.id) as student_exam_progress_count
         from lms.exam_topics t where ${whereExamSpace}
        order by t.is_manual asc, t.created_at desc`, params)).rows;
    return topics.map((t: any) => ({
      ...t,
      exam_topic_weightage: t.exam_topic_weightage,
      exam_topic_attachments: t.exam_topic_attachments,
      student_exam_progress: [{ count: t.student_exam_progress_count }],
    }));
  }

  async getExamTopics(examSpaceId: string) {
    return this.topicWithRelations(`t.exam_space_id = $1`, [examSpaceId]);
  }

  async updateExamTopic(userId: string, topicId: string, dto: UpdateExamTopicDto) {
    const topic = await this.db.maybeOne<any>(`select exam_space_id from lms.exam_topics where id = $1`, [topicId]);
    if (!topic) throw new NotFoundException('Topic not found');
    await this.verifyTeacherForSpace(userId, topic.exam_space_id, 'Not authorized to update this topic');
    const sets: string[] = []; const vals: any[] = []; let i = 1;
    if (dto.title !== undefined) { sets.push(`title = $${i++}`); vals.push(dto.title); }
    if (dto.description !== undefined) { sets.push(`description = $${i++}`); vals.push(dto.description); }
    // Legacy DTO allowed `importance` on update but PostgREST would fail writing unknown
    // column to exam_topics; route it to weightage table instead.
    if ((dto as any).importance !== undefined) {
      await this.setTopicImportance(userId, topicId, (dto as any).importance).catch(()=>undefined);
    }
    if (!sets.length) return topic;
    vals.push(topicId);
    return this.db.one(`update lms.exam_topics set ${sets.join(', ')}, updated_at = now() where id = $${i} returning *`, vals);
  }

  async deleteExamTopic(userId: string, topicId: string) {
    const topic = await this.db.maybeOne<any>(`select exam_space_id from lms.exam_topics where id = $1`, [topicId]);
    if (!topic) throw new NotFoundException('Topic not found');
    await this.verifyTeacherForSpace(userId, topic.exam_space_id, 'Not authorized to delete this topic');
    await this.db.query(`delete from lms.student_exam_progress where exam_topic_id = $1`, [topicId]).catch(()=>undefined);
    await this.db.query(`delete from lms.exam_topic_weightage where exam_topic_id = $1`, [topicId]).catch(()=>undefined);
    await this.db.query(`delete from lms.exam_topic_attachments where exam_topic_id = $1`, [topicId]).catch(()=>undefined);
    await this.db.query(`delete from lms.exam_topics where id = $1`, [topicId]);
    return { success: true };
  }

  async starContent(userId: string, examSpaceId: string, sourceType: ExamTopicSource, sourceId: string, title?: string) {
    await this.verifySource(sourceType, sourceId);
    const existing = await this.db.maybeOne(`select id from lms.exam_topics where exam_space_id = $1 and source_type = $2 and source_id = $3`, [examSpaceId, sourceType, sourceId]);
    if (existing) throw new BadRequestException('This content is already in exam topics');
    const sourceData = await this.getSourceData(sourceType, sourceId);
    return this.db.one(
      `insert into lms.exam_topics (exam_space_id,title,description,source_type,source_id,is_manual,created_by)
       values ($1,$2,$3,$4,$5,false,$6) returning *`,
      [examSpaceId, title || sourceData.title, sourceData.description, sourceType, sourceId, userId]);
  }

  async starToImportantTopics(userId: string, classId: string, sourceType: ExamTopicSource, sourceId: string | null, title: string, unit: string, attachments?: any[]) {
    await this.verifySource(sourceType, sourceId);
    let realClassId: string;
    try { realClassId = await this.classBridge.getClassId(classId); }
    catch { throw new BadRequestException('Subject not found or no teacher assigned'); }

    let examSpace = await this.db.maybeOne<any>(`select id from lms.exam_spaces where class_id = $1 and title = 'Important Topics'`, [realClassId]);
    if (!examSpace) {
      examSpace = await this.db.one<any>(
        `insert into lms.exam_spaces (class_id,title,description,exam_date,created_by) values ($1,'Important Topics','Auto-generated space for starred posts and resources', now(), $2) returning id`,
        [realClassId, userId]);
    }

    const dbSourceType = sourceType === ExamTopicSource.RESOURCE ? ExamTopicSource.MANUAL : sourceType;
    const existing = sourceId
      ? await this.db.maybeOne(`select id from lms.exam_topics where exam_space_id = $1 and source_type = $2 and description = $3 and source_id = $4`, [examSpace.id, dbSourceType, unit, sourceId])
      : await this.db.maybeOne(`select id from lms.exam_topics where exam_space_id = $1 and source_type = $2 and description = $3 and source_id is null and title = $4`, [examSpace.id, dbSourceType, unit, title]);
    if (existing) return existing;

    const topic = await this.db.one<any>(
      `insert into lms.exam_topics (exam_space_id,title,description,source_type,source_id,is_manual,created_by)
       values ($1,$2,$3,$4,$5,$6,$7) returning *`,
      [examSpace.id, title, unit, dbSourceType, sourceId, dbSourceType === ExamTopicSource.MANUAL || !sourceId, userId]);

    if (attachments?.length) {
      try {
        for (const att of attachments) {
          await this.db.query(
            `insert into lms.exam_topic_attachments (exam_topic_id,file_url,file_name,file_type,file_size,uploaded_by) values ($1,$2,$3,$4,$5,$6)`,
            [topic.id, att.file_url, att.file_name, att.file_type || null, att.file_size || 0, userId]);
        }
      } catch (e) { this.logger.error('Failed to attach files', e as Error); }
    }
    return this.withAttachments(topic);
  }

  async setTopicImportance(userId: string, topicId: string, importance: string) {
    const topic = await this.db.maybeOne<any>(`select exam_space_id from lms.exam_topics where id = $1`, [topicId]);
    if (!topic) throw new NotFoundException('Topic not found');
    await this.verifyTeacherForSpace(userId, topic.exam_space_id, 'Not authorized to set importance');
    return this.db.one(
      `insert into lms.exam_topic_weightage (exam_topic_id, importance) values ($1,$2)
       on conflict (exam_topic_id) do update set importance = excluded.importance, last_updated = now()
       returning *`, [topicId, importance]);
  }

  async getTopicsWithImportance(examSpaceId: string) {
    return this.topicWithRelations(`t.exam_space_id = $1`, [examSpaceId]);
  }

  async getTopicsBySource(examSpaceId: string, sourceType: ExamTopicSource) {
    return (await this.db.query(`select * from lms.exam_topics where exam_space_id = $1 and source_type = $2`, [examSpaceId, sourceType])).rows;
  }

  private tableFor(sourceType: ExamTopicSource): string | null {
    const map: Record<string,string> = {
      [ExamTopicSource.NOTE]: 'lms.class_posts',
      [ExamTopicSource.ASSIGNMENT]: 'lms.assignments',
      [ExamTopicSource.ASSESSMENT]: 'lms.assessments',
      [ExamTopicSource.QUESTION]: 'lms.assessments', // target has no assessment_questions table; assessments is closest verified table
      [ExamTopicSource.RESOURCE]: 'lms.class_resources',
    };
    return map[sourceType] ?? null;
  }

  private async verifySource(sourceType: ExamTopicSource, sourceId: string | null) {
    if (sourceType === ExamTopicSource.MANUAL) return;
    if (!sourceId) return;
    const table = this.tableFor(sourceType);
    if (!table) throw new BadRequestException('Invalid source type');
    const data = await this.db.maybeOne(`select id from ${table} where id = $1`, [sourceId]).catch(()=>null);
    if (!data) throw new NotFoundException(`${sourceType} not found`);
  }

  private async getSourceData(sourceType: ExamTopicSource, sourceId: string) {
    const table = this.tableFor(sourceType);
    if (!table) return { title: `${sourceType} - ${sourceId}`, description: '' };
    // Columns differ per table; fetch tolerant subset via to_jsonb probing a few known cols.
    let row: any = null;
    try {
      row = await this.db.maybeOne<any>(`select to_jsonb(t) as j from ${table} t where id = $1`, [sourceId]);
    } catch { row = null; }
    const j = row?.j ?? {};
    return {
      title: j.title || j.topic_name || `${sourceType} - ${sourceId}`,
      description: j.content || j.description || j.summary || '',
    };
  }
}
