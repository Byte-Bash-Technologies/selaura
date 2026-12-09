import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { AttendanceMethod } from '../../common/enums/attendance-method.enum';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class OpsAttendanceSessionsService {
  private readonly logger = new Logger(OpsAttendanceSessionsService.name);

  constructor(private readonly db: DatabaseService) {}

  async create(dto: {
    institutionId: string;
    sessionType: 'EVENT' | 'CLASS_SESSION';
    agendaId?: string | null;
    subjectId?: string | null;
    sessionDate: string;
    startTime: string;
    endTime: string;
    status?: 'OPEN' | 'CLOSED' | 'CANCELLED';
    createdBy?: string | null;
  }) {
    // validate: if EVENT, agendaId required; if CLASS_SESSION, subjectId required
    if (dto.sessionType === 'EVENT' && !dto.agendaId) {
      throw new BadRequestException('EVENT sessions require agendaId');
    }
    if (dto.sessionType === 'CLASS_SESSION' && !dto.subjectId) {
      throw new BadRequestException('CLASS_SESSION sessions require subjectId');
    }

    // validate that agenda belongs to institution if agendaId provided
    if (dto.agendaId) {
      const agenda = await this.db.maybeOne(
        `SELECT id FROM ops.agendas WHERE id = $1::uuid AND institution_id = $2::uuid`,
        [dto.agendaId, dto.institutionId],
      );
      if (!agenda) throw new BadRequestException('Agenda not found in this institution');
    }

    // validate that subject exists in lms if subjectId provided
    if (dto.subjectId) {
      const sub = await this.db.maybeOne(
        `SELECT id FROM lms.subjects WHERE id = $1`,
        [dto.subjectId],
      );
      if (!sub) throw new BadRequestException('Subject not found');
    }

    const result = await this.db.one(
      `INSERT INTO ops.attendance_sessions
         (id, institution_id, session_type, agenda_id, subject_id,
          session_date, start_time, end_time, status, created_by)
       VALUES ($1::uuid, $2::uuid, $3::text, $4::uuid, $5::uuid,
          $6::date, $7::time, $8::time, $9::text, $10::uuid)
       RETURNING id`,
      [
        uuidv4(),
        dto.institutionId,
        dto.sessionType,
        dto.agendaId || null,
        dto.subjectId || null,
        dto.sessionDate,
        dto.startTime,
        dto.endTime,
        dto.status ?? 'OPEN',
        dto.createdBy || null,
      ],
    );
    return { id: result.id };
  }

  async findAll(query: {
    institutionId: string;
    sessionType?: 'EVENT' | 'CLASS_SESSION';
    agendaId?: string;
    status?: 'OPEN' | 'CLOSED' | 'CANCELLED';
    page?: number;
    limit?: number;
  }) {
    const { institutionId } = query;
    const where: string[] = ['i.id = s.institution_id'];
    const values: unknown[] = [institutionId];
    const ref = (val: unknown) => {
      values.push(val);
      return `$${values.length}`;
    };

    if (query.sessionType) {
      where.push(`s.session_type = ${ref(query.sessionType)}`);
    }
    if (query.agendaId) {
      where.push(`s.agenda_id = ${ref(query.agendaId)}`);
    }
    if (query.status) {
      where.push(`s.status = ${ref(query.status)}`);
    }

    const sql = `
      SELECT s.*, a.title as agenda_title, d.name as department_name
      FROM ops.attendance_sessions s
      LEFT JOIN ops.agendas a ON a.id = s.agenda_id
      LEFT JOIN core.departments d ON d.id = a.department_id
      WHERE ${where.join(' AND ')}
      ORDER BY s.session_date DESC, s.start_time DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;
    values.push(query.limit ?? 20, (query.page ?? 1) - 1);

    const rows = await this.db.query<{
      id: string;
      institution_id: string;
      session_type: string;
      agenda_id?: string | null;
      subject_id?: string | null;
      session_date: string;
      start_time: string;
      end_time: string;
      status: string;
      created_by?: string | null;
      created_at: string;
      updated_at?: string | null;
      agenda_title?: string | null;
      department_name?: string | null;
    }>(sql);

    const countSql = `
      SELECT COUNT(*)::int as total
      FROM ops.attendance_sessions s
      WHERE ${where.join(' AND ')}
    `;
    const countResult = await this.db.one<{ total: string }>(countSql);
    const total = parseInt(countResult.total, 10);

    return { data: rows, meta: { total, page: query.page ?? 1, limit: query.limit ?? 20 } };
  }

  async findOne(id: string, institutionId: string) {
    const result = await this.db.maybeOne<{
      id: string;
      institution_id: string;
      session_type: string;
      agenda_id?: string | null;
      subject_id?: string | null;
      session_date: string;
      start_time: string;
      end_time: string;
      status: string;
      created_by?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      SELECT s.*, a.title as agenda_title, d.name as department_name
      FROM ops.attendance_sessions s
      LEFT JOIN ops.agendas a ON a.id = s.agenda_id
      LEFT JOIN core.departments d ON d.id = a.department_id
      WHERE s.id = $1::uuid AND s.institution_id = $2::uuid
    `, [id, institutionId]);

    if (!result) throw new NotFoundException('Attendance session not found');
    return result;
  }

  async update(id: string, dto: {
    status?: 'OPEN' | 'CLOSED' | 'CANCELLED';
    sessionDate?: string;
    startTime?: string;
    endTime?: string;
  }, institutionId: string) {
    const existing = await this.findOne(id, institutionId);

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };

    if (dto.status !== undefined) push('status = ?', dto.status);
    if (dto.sessionDate !== undefined) push('session_date = ?', dto.sessionDate);
    if (dto.startTime !== undefined) push('start_time = ?', dto.startTime);
    if (dto.endTime !== undefined) push('end_time = ?', dto.endTime);

    if (fields.length === 0) throw new BadRequestException('No fields to update');

    const result = await this.db.one<{
      id: string;
      institution_id: string;
      session_type: string;
      agenda_id?: string | null;
      subject_id?: string | null;
      session_date: string;
      start_time: string;
      end_time: string;
      status: string;
      created_by?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      UPDATE ops.attendance_sessions SET ${fields.join(', ')}
        WHERE id = $${values.length + 1} AND institution_id = $${values.length + 2}
        RETURNING *
    `, [...values, id, institutionId]);

    return result;
  }

  async remove(id: string, institutionId: string) {
    await this.findOne(id, institutionId);
    await this.db.query(
      `DELETE FROM ops.attendance_sessions WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [id, institutionId],
    );
    return { message: 'Attendance session deleted' };
  }
}
