import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { ClassBridgeService } from './class-bridge.service';

@Injectable()
export class CalendarService {
  private readonly logger = new Logger(CalendarService.name);
  constructor(
    private readonly db: DatabaseService,
    private readonly classBridge: ClassBridgeService,
  ) {}

  async getClassCalendar(subjectId: string, fromDate?: Date, toDate?: Date) {
    const from = fromDate
      ? fromDate.toISOString()
      : new Date(new Date().getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const to = toDate
      ? toDate.toISOString()
      : new Date(new Date().getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();

    const assignmentEvents = (await this.db.query(
      `select id, title, due_date, assignment_type from lms.assignments
        where subject_id = $1 and deleted_at is null and due_date is not null
          and due_date >= $2 and due_date <= $3`,
      [subjectId, from, to],
    )).rows;
    const assessmentEvents = (await this.db.query(
      `select id, topic_name, scheduled_at from lms.assessments
        where subject_id = $1 and scheduled_at is not null
          and scheduled_at >= $2 and scheduled_at <= $3`,
      [subjectId, from, to],
    )).rows;
    const postEvents = (await this.db.query(
      `select id, title, type, created_at from lms.class_posts
        where class_id = $1 and type in ('ANNOUNCEMENT','REMINDER')`,
      [subjectId],
    )).rows;

    const events = [
      ...assignmentEvents.map((e: any) => ({
        id: `assignment-${e.id}`, title: e.title, date: e.due_date,
        type: 'ASSIGNMENT', source_type: 'assignment', source_id: e.id,
      })),
      ...assessmentEvents.map((e: any) => ({
        id: `assessment-${e.id}`, title: e.topic_name, date: e.scheduled_at,
        type: 'ASSESSMENT', source_type: 'assessment', source_id: e.id,
      })),
      ...postEvents.map((e: any) => ({
        id: `post-${e.id}`, title: e.title, date: e.created_at,
        type: e.type === 'REMINDER' ? 'REMINDER' : 'ANNOUNCEMENT',
        source_type: 'post', source_id: e.id,
      })),
    ];
    this.logger.log(`EVENTS LENGTH: ${events.length}`);
    return events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }

  async getEventDetails(sourceType: string, sourceId: string) {
    switch (sourceType) {
      case 'assignment': {
        const data = await this.db.maybeOne(`select * from lms.assignments where id = $1`, [sourceId]);
        return data ? { type: 'ASSIGNMENT', ...data } : { type: 'ASSIGNMENT' };
      }
      case 'assessment': {
        const data = await this.db.maybeOne(`select * from lms.assessments where id = $1`, [sourceId]);
        return data ? { type: 'ASSESSMENT', ...data } : { type: 'ASSESSMENT' };
      }
      case 'post': {
        const data = await this.db.maybeOne(`select * from lms.class_posts where id = $1`, [sourceId]);
        return data ? { type: 'POST', ...data } : { type: 'POST' };
      }
      default:
        return null;
    }
  }

  async getUpcomingDeadlines(subjectId: string, days: number = 7) {
    const now = new Date();
    const future = new Date(now.getTime() + Number(days) * 24 * 60 * 60 * 1000);
    const assignments = (await this.db.query(
      `select id, title, due_date from lms.assignments
        where subject_id = $1 and deleted_at is null and due_date is not null
          and due_date >= $2 and due_date <= $3 order by due_date asc`,
      [subjectId, now.toISOString(), future.toISOString()],
    )).rows;
    const assessments = (await this.db.query(
      `select id, topic_name, scheduled_at from lms.assessments
        where subject_id = $1 and scheduled_at is not null
          and scheduled_at >= $2 and scheduled_at <= $3 order by scheduled_at asc`,
      [subjectId, now.toISOString(), future.toISOString()],
    )).rows;
    return { assignments, assessments };
  }

  async createEvent(userId: string, classId: string, body: { title: string; description?: string; date: string; type?: string }) {
    let resolvedClassId: string;
    try {
      resolvedClassId = await this.classBridge.getClassId(classId);
    } catch (e) {
      throw new BadRequestException((e as Error).message || 'Subject not found or no teacher assigned');
    }
    try {
      await this.classBridge.verifyTeacherByClassId(userId, resolvedClassId);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    const eventType = body.type === 'REMINDER' || body.type === 'deadline' ? 'REMINDER' : 'ANNOUNCEMENT';
    // lms.class_posts has no `description` column in target schema; content carries it.
    const post = await this.db.one<any>(
      `insert into lms.class_posts (class_id, teacher_id, title, content, type, scheduled_at)
       values ($1,$2,$3,$4,$5,$6) returning *`,
      [resolvedClassId, userId, body.title, body.description || body.title, eventType, body.date || null],
    ).catch((e) => { throw new BadRequestException(e.message); });
    return {
      id: `post-${post.id}`, title: post.title,
      date: post.scheduled_at || post.created_at,
      type: eventType, source_type: 'post', source_id: post.id,
    };
  }

  async getEventsByDate(subjectId: string, date: Date) {
    const dateStr = date.toISOString().split('T')[0];
    const assignments = (await this.db.query(
      `select * from lms.assignments where subject_id = $1 and deleted_at is null and due_date::date = $2::date`,
      [subjectId, dateStr],
    )).rows;
    const assessments = (await this.db.query(
      `select * from lms.assessments where subject_id = $1 and scheduled_at::date = $2::date`,
      [subjectId, dateStr],
    )).rows;
    const posts = (await this.db.query(
      `select * from lms.class_posts where class_id = $1 and created_at::date = $2::date`,
      [subjectId, dateStr],
    )).rows;
    return { assignments, assessments, posts };
  }
}
