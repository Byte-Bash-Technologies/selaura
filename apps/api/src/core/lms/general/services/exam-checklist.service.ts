import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { ClassBridgeService } from './class-bridge.service';
import { CreateStudentProgressDto } from '../dto/exam-mode.dto';

@Injectable()
export class ExamChecklistService {
  constructor(private readonly db: DatabaseService, private readonly classBridge: ClassBridgeService) {}

  async updateStudentProgress(userId: string, examSpaceId: string, studentId: string, dto: CreateStudentProgressDto) {
    const { exam_topic_id, completed } = dto;
    const topic = await this.db.maybeOne<any>(`select exam_space_id from lms.exam_topics where id = $1`, [exam_topic_id]);
    if (!topic || topic.exam_space_id !== examSpaceId) throw new BadRequestException('Topic does not belong to this exam space');
    const examSpace = await this.db.maybeOne<any>(`select class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    if (userId !== studentId) {
      try { await this.classBridge.verifyTeacherByClassId(userId, examSpace.class_id); }
      catch { throw new BadRequestException('Not authorized to update this student progress'); }
    }
    return this.db.one(
      `insert into lms.student_exam_progress (exam_topic_id, student_id, completed, exam_space_id, checked_at)
       values ($1,$2,$3,$4, now())
       on conflict (exam_topic_id, student_id) do update
         set completed = excluded.completed, exam_space_id = excluded.exam_space_id, checked_at = now(), updated_at = now()
       returning *`,
      [exam_topic_id, studentId, completed, examSpaceId]);
  }

  async getStudentChecklist(examSpaceId: string, studentId: string) {
    const topics = (await this.db.query(
      `select t.id, t.title, t.description, t.source_type, t.source_id, t.is_manual, t.created_at,
              coalesce((select jsonb_agg(jsonb_build_object('importance', w.importance)) from lms.exam_topic_weightage w where w.exam_topic_id = t.id), '[]'::jsonb) as exam_topic_weightage,
              p.completed, p.updated_at as progress_updated_at
         from lms.exam_topics t
         left join lms.student_exam_progress p on p.exam_topic_id = t.id and p.student_id = $2
        where t.exam_space_id = $1
        order by t.created_at asc`, [examSpaceId, studentId])).rows;
    const merged = topics.map((t: any) => ({
      id: t.id, title: t.title, description: t.description, source_type: t.source_type,
      source_id: t.source_id, is_manual: t.is_manual, created_at: t.created_at,
      exam_topic_weightage: t.exam_topic_weightage,
      completed: t.completed ?? false,
      last_updated: t.progress_updated_at ?? null,
    }));
    const completedCount = merged.filter((t:any)=>t.completed).length;
    return {
      topics: merged,
      progress: { completed: completedCount, total: merged.length, percentage: merged.length ? Math.round((completedCount/merged.length)*100) : 0 },
    };
  }

  async getClassChecklist(examSpaceId: string) {
    const examSpace = await this.db.maybeOne<any>(`select class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    const students = (await this.db.query(
      `select se.student_account_id as student_id,
              jsonb_build_object('id', a.id, 'full_name', a.full_name, 'email', a.email) as users
         from lms.student_enrollments se left join core.accounts a on a.id = se.student_account_id
        where se.subject_id = $1`, [examSpace.class_id])).rows;
    if (!students.length) return [];
    const topics = (await this.db.query(`select id from lms.exam_topics where exam_space_id = $1`, [examSpaceId])).rows;
    if (!topics.length) return students.map((s:any)=>({ student:{id:s.student_id, name:s.users?.full_name, email:s.users?.email}, completed:0, total:0, percentage:0 }));
    const progress = (await this.db.query(
      `select student_id, count(*)::int as cnt from lms.student_exam_progress
        where student_id = any($1::uuid[]) and exam_topic_id = any($2::uuid[]) and completed = true group by student_id`,
      [students.map((s:any)=>s.student_id), topics.map((t:any)=>t.id)])).rows;
    const byStudent = new Map(progress.map((p:any)=>[p.student_id, p.cnt]));
    return students.map((s:any)=>({
      student: { id: s.student_id, name: s.users?.full_name, email: s.users?.email },
      completed: byStudent.get(s.student_id) ?? 0,
      total: topics.length,
      percentage: topics.length ? Math.round(((byStudent.get(s.student_id)??0)/topics.length)*100) : 0,
    }));
  }

  async getTopicCompletion(examSpaceId: string, topicId: string) {
    const examSpace = await this.db.maybeOne<any>(`select class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    const total = await this.db.one<{c:string}>(`select count(*)::text as c from lms.student_enrollments where subject_id = $1`, [examSpace.class_id]);
    const done = await this.db.one<{c:string}>(`select count(*)::text as c from lms.student_exam_progress where exam_topic_id = $1 and completed = true`, [topicId]);
    const totalStudents = Number(total.c), completedCount = Number(done.c);
    return { topic_id: topicId, total_students: totalStudents, completed: completedCount, percentage: totalStudents ? Math.round((completedCount/totalStudents)*100) : 0 };
  }

  async resetStudentProgress(userId: string, examSpaceId: string, studentId: string) {
    const examSpace = await this.db.maybeOne<any>(`select class_id from lms.exam_spaces where id = $1`, [examSpaceId]);
    if (!examSpace) throw new NotFoundException('Exam space not found');
    try { await this.classBridge.verifyTeacherByClassId(userId, examSpace.class_id); }
    catch { throw new BadRequestException('Not authorized to reset student progress'); }
    await this.db.query(
      `delete from lms.student_exam_progress where student_id = $1 and exam_topic_id in (select id from lms.exam_topics where exam_space_id = $2)`,
      [studentId, examSpaceId]);
    return { success: true };
  }

  async getBulkStudentProgress(examSpaceId: string, studentIds: string[]) {
    const result: Record<string, {completed:number; total:number}> = {};
    (studentIds ?? []).forEach((id)=>{ result[id] = { completed: 0, total: 0 }; });
    if (!studentIds?.length) return result;
    const progress = (await this.db.query(
      `select exam_topic_id, student_id, completed from lms.student_exam_progress
        where exam_space_id = $1 and student_id = any($2::uuid[])`,
      [examSpaceId, studentIds])).rows;
    progress.forEach((p:any)=>{
      if (!result[p.student_id]) result[p.student_id] = { completed: 0, total: 0 };
      result[p.student_id].total++; if (p.completed) result[p.student_id].completed++;
    });
    return result;
  }
}
