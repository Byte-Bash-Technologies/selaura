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
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class OpsExamDutyService {
  private readonly logger = new Logger(OpsExamDutyService.name);

  constructor(private readonly db: DatabaseService) {}

  async createSchedule(dto: {
    institutionId: string;
    departmentId?: string | null;
    title: string;
    examDate: string;
    startTime: string;
    endTime: string;
    semester?: number | null;
    isPublished?: boolean;
    createdBy?: string | null;
  }) {
    // validate department if provided
    if (dto.departmentId) {
      const dept = await this.db.maybeOne(
        `SELECT id FROM core.departments WHERE id = $1::uuid AND institution_id = $2::uuid`,
        [dto.departmentId, dto.institutionId],
      );
      if (!dept) throw new BadRequestException('Department not found in this institution');
    }

    const result = await this.db.one(
      `INSERT INTO ops.exam_schedules
         (id, institution_id, department_id, title, exam_date,
          start_time, end_time, semester, is_published, created_by)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4::text, $5::date,
          $6::time, $7::time, $8::integer, $9::boolean, $10::uuid)
       RETURNING id`,
      [
        uuidv4(),
        dto.institutionId,
        dto.departmentId || null,
        dto.title,
        dto.examDate,
        dto.startTime,
        dto.endTime,
        dto.semester ?? null,
        dto.isPublished ?? false,
        dto.createdBy || null,
      ],
    );
    return { id: result.id };
  }

  async findAllSchedules(query: {
    institutionId: string;
    departmentId?: string;
    isPublished?: boolean;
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

    if (query.departmentId) {
      where.push(`s.department_id = ${ref(query.departmentId)}`);
    }
    if (query.isPublished !== undefined) {
      where.push(`s.is_published = ${ref(query.isPublished)}`);
    }

    const sql = `
      SELECT s.*, d.name as department_name
      FROM ops.exam_schedules s
      LEFT JOIN core.departments d ON d.id = s.department_id
      WHERE ${where.join(' AND ')}
      ORDER BY s.exam_date DESC, s.start_time DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;
    values.push(query.limit ?? 20, (query.page ?? 1) - 1);

    const rows = await this.db.query<{
      id: string;
      institution_id: string;
      department_id?: string | null;
      title: string;
      exam_date: string;
      start_time: string;
      end_time: string;
      semester?: number | null;
      is_published: boolean;
      created_by?: string | null;
      created_at: string;
      updated_at?: string | null;
      department_name?: string | null;
    }>(sql);

    const countSql = `
      SELECT COUNT(*)::int as total
      FROM ops.exam_schedules s
      WHERE ${where.join(' AND ')}
    `;
    const countResult = await this.db.one<{ total: string }>(countSql);
    const total = parseInt(countResult.total, 10);

    return { data: rows, meta: { total, page: query.page ?? 1, limit: query.limit ?? 20 } };
  }

  async findOneSchedule(id: string, institutionId: string) {
    const result = await this.db.maybeOne<{
      id: string;
      institution_id: string;
      department_id?: string | null;
      title: string;
      exam_date: string;
      start_time: string;
      end_time: string;
      semester?: number | null;
      is_published: boolean;
      created_by?: string | null;
      created_at: string;
      updated_at?: string | null;
      department_name?: string | null;
    }>(`
      SELECT s.*, d.name as department_name
      FROM ops.exam_schedules s
      LEFT JOIN core.departments d ON d.id = s.department_id
      WHERE s.id = $1::uuid AND s.institution_id = $2::uuid
    `, [id, institutionId]);

    if (!result) throw new NotFoundException('Exam schedule not found');
    return result;
  }

  async updateSchedule(
    id: string,
    dto: {
      title?: string;
      departmentId?: string | null;
      examDate?: string;
      startTime?: string;
      endTime?: string;
      semester?: number | null;
      isPublished?: boolean;
    },
    institutionId: string,
  ) {
    const existing = await this.findOneSchedule(id, institutionId);

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };

    if (dto.title !== undefined) push('title = ?', dto.title);
    if (dto.departmentId !== undefined) push('department_id = ?', dto.departmentId);
    if (dto.examDate !== undefined) push('exam_date = ?', dto.examDate);
    if (dto.startTime !== undefined) push('start_time = ?', dto.startTime);
    if (dto.endTime !== undefined) push('end_time = ?', dto.endTime);
    if (dto.semester !== undefined) push('semester = ?', dto.semester);
    if (dto.isPublished !== undefined) push('is_published = ?', dto.isPublished);

    if (fields.length === 0) throw new BadRequestException('No fields to update');

    const result = await this.db.one<{
      id: string;
      institution_id: string;
      department_id?: string | null;
      title: string;
      exam_date: string;
      start_time: string;
      end_time: string;
      semester?: number | null;
      is_published: boolean;
      created_by?: string | null;
      created_at: string;
      updated_at?: string | null;
      department_name?: string | null;
    }>(`
      UPDATE ops.exam_schedules SET ${fields.join(', ')}
        WHERE id = $${values.length + 1} AND institution_id = $${values.length + 2}
        RETURNING *
    `, [...values, id, institutionId]);

    return result;
  }

  async removeSchedule(id: string, institutionId: string) {
    await this.findOneSchedule(id, institutionId);
    await this.db.query(
      `DELETE FROM ops.exam_schedules WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [id, institutionId],
    );
    return { message: 'Exam schedule deleted' };
  }

  async createAllotment(dto: {
    institutionId: string;
    scheduleId: string;
    hallId: string;
    accountId: string;
    dutyRole: 'CHIEF' | 'INVIGILATOR' | 'RELIEF';
    status?: 'ALLOTTED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';
    allottedBy?: string | null;
  }) {
    // validate schedule exists and belongs to institution
    const schedule = await this.db.maybeOne(
      `SELECT id FROM ops.exam_schedules WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [dto.scheduleId, dto.institutionId],
    );
    if (!schedule) throw new NotFoundException('Exam schedule not found');

    // validate hall exists and belongs to institution
    const hall = await this.db.maybeOne(
      `SELECT id FROM ops.exam_halls WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [dto.hallId, dto.institutionId],
    );
    if (!hall) throw new BadRequestException('Exam hall not found');

    // validate account exists and belongs to institution
    const account = await this.db.maybeOne(
      `SELECT id FROM core.accounts WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [dto.accountId, dto.institutionId],
    );
    if (!account) throw new NotFoundException('Account not found');

    // validate duty role
    if (!['CHIEF', 'INVIGILATOR', 'RELIEF'].includes(dto.dutyRole)) {
      throw new BadRequestException('Invalid duty role');
    }

    const result = await this.db.one(
      `INSERT INTO ops.exam_duty_allotments
         (id, institution_id, schedule_id, hall_id, account_id,
          duty_role, status, allotted_by)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
          $6::text, $7::text, $8::uuid)
       RETURNING id`,
      [
        uuidv4(),
        dto.institutionId,
        dto.scheduleId,
        dto.hallId,
        dto.accountId,
        dto.dutyRole,
        dto.status ?? 'ALLOTTED',
        dto.allottedBy || null,
      ],
    );
    return { id: result.id };
  }

  async findAllAllotments(query: {
    institutionId: string;
    scheduleId?: string;
    accountId?: string;
    dutyRole?: 'CHIEF' | 'INVIGILATOR' | 'RELIEF';
    status?: 'ALLOTTED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';
    page?: number;
    limit?: number;
  }) {
    const { institutionId } = query;
    const where: string[] = ['i.id = a.institution_id'];
    const values: unknown[] = [institutionId];
    const ref = (val: unknown) => {
      values.push(val);
      return `$${values.length}`;
    };

    if (query.scheduleId) {
      where.push(`a.schedule_id = ${ref(query.scheduleId)}`);
    }
    if (query.accountId) {
      where.push(`a.account_id = ${ref(query.accountId)}`);
    }
    if (query.dutyRole) {
      where.push(`a.duty_role = ${ref(query.dutyRole)}`);
    }
    if (query.status) {
      where.push(`a.status = ${ref(query.status)}`);
    }

    const sql = `
      SELECT a.*, s.title as schedule_title, h.block_name as hall_name,
             d.name as department_name, ac.display_name as account_name
      FROM ops.exam_duty_allotments a
      JOIN ops.exam_schedules s ON s.id = a.schedule_id
      JOIN ops.exam_halls h ON h.id = a.hall_id
      LEFT JOIN core.departments d ON d.id = (SELECT department_id FROM core.accounts WHERE id = a.account_id)
      LEFT JOIN core.accounts ac ON ac.id = a.account_id
      WHERE ${where.join(' AND ')}
      ORDER BY a.created_at DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;
    values.push(query.limit ?? 20, (query.page ?? 1) - 1);

    const rows = await this.db.query<{
      id: string;
      institution_id: string;
      schedule_id?: string | null;
      hall_id?: string | null;
      account_id?: string | null;
      duty_role?: string | null;
      status?: string | null;
      allotted_by?: string | null;
      created_at: string;
      updated_at?: string | null;
      schedule_title?: string | null;
      hall_name?: string | null;
      department_name?: string | null;
      account_name?: string | null;
    }>(sql);

    const countSql = `
      SELECT COUNT(*)::int as total
      FROM ops.exam_duty_allotments a
      WHERE ${where.join(' AND ')}
    `;
    const countResult = await this.db.one<{ total: string }>(countSql);
    const total = parseInt(countResult.total, 10);

    return { data: rows, meta: { total, page: query.page ?? 1, limit: query.limit ?? 20 } };
  }

  async findOneAllotment(id: string, institutionId: string) {
    const result = await this.db.maybeOne<{
      id: string;
      institution_id: string;
      schedule_id?: string | null;
      hall_id?: string | null;
      account_id?: string | null;
      duty_role?: string | null;
      status?: string | null;
      allotted_by?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      SELECT a.*, s.title as schedule_title, h.block_name as hall_name
      FROM ops.exam_duty_allotments a
      JOIN ops.exam_schedules s ON s.id = a.schedule_id
      JOIN ops.exam_halls h ON h.id = a.hall_id
      WHERE a.id = $1::uuid AND a.institution_id = $2::uuid
    `, [id, institutionId]);

    if (!result) throw new NotFoundException('Exam duty allotment not found');
    return result;
  }

  async updateAllotment(
    id: string,
    dto: {
      dutyRole?: 'CHIEF' | 'INVIGILATOR' | 'RELIEF';
      status?: 'ALLOTTED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';
      allottedBy?: string | null;
    },
    institutionId: string,
  ) {
    const existing = await this.findOneAllotment(id, institutionId);

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };

    if (dto.dutyRole !== undefined) push('duty_role = ?', dto.dutyRole);
    if (dto.status !== undefined) push('status = ?', dto.status);
    if (dto.allottedBy !== undefined) push('allotted_by = ?', dto.allottedBy);

    if (fields.length === 0) throw new BadRequestException('No fields to update');

    const result = await this.db.one<{
      id: string;
      institution_id: string;
      schedule_id?: string | null;
      hall_id?: string | null;
      account_id?: string | null;
      duty_role?: string | null;
      status?: string | null;
      allotted_by?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      UPDATE ops.exam_duty_allotments SET ${fields.join(', ')}
        WHERE id = $${values.length + 1} AND institution_id = $${values.length + 2}
        RETURNING *
    `, [...values, id, institutionId]);

    return result;
  }

  async removeAllotment(id: string, institutionId: string) {
    await this.findOneAllotment(id, institutionId);
    await this.db.query(
      `DELETE FROM ops.exam_duty_allotments WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [id, institutionId],
    );
    return { message: 'Exam duty allotment deleted' };
  }
}
