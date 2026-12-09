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
import { displayName } from '../../common/utils/display-name';
import { AttendanceMethod } from '../../common/enums/attendance-method.enum';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class OpsAgendasService {
  private readonly logger = new Logger(OpsAgendasService.name);

  constructor(private readonly db: DatabaseService) {}

  async create(dto: {
    institutionId: string;
    title: string;
    description?: string | null;
    agendaDate: string;
    startTime: string;
    endTime: string;
    venue?: string | null;
    agendaType: string;
    departmentId?: string | null;
    committeeId?: string | null;
    committeeEventId?: string | null;
    targets?: { targetType: string; targetId?: string | null; yearOfStudy?: number | null }[];
  }) {
    // validate targets
    if (dto.targets && dto.targets.length > 0) {
      for (const t of dto.targets) {
        if (t.targetType === 'DEPARTMENT' && !t.targetId) {
          throw new BadRequestException('Department target needs targetId');
        }
        if (t.targetType === 'INDIVIDUAL' && !t.targetId) {
          throw new BadRequestException('Individual target needs targetId');
        }
      }
    }

    const result = await this.db.one<{ id: string }>(
      `INSERT INTO ops.agendas
         (id, institution_id, title, description, agenda_date,
          start_time, end_time, venue, agenda_type, department_id,
          committee_id, committee_event_id)
       VALUES ($1::uuid, $2::uuid, $3, $4::text, $5::date,
          $6::time, $7::time, $8::text, $9::text, $10::uuid,
          $11::uuid, $12::text)
       RETURNING id`,
      [
        uuidv4(),
        dto.institutionId,
        dto.title,
        dto.description,
        dto.agendaDate,
        dto.startTime,
        dto.endTime,
        dto.venue,
        dto.agendaType,
        dto.departmentId || null,
        dto.committeeId || null,
        dto.committeeEventId || null,
      ],
    );
    return { id: result.id };
  }

  async findAll(query: {
    institutionId: string;
    status?: string;
    agendaType?: string;
    period?: 'today' | 'upcoming' | 'past';
    page?: number;
    limit?: number;
  }) {
    const { institutionId } = query;
    const where: string[] = [`a.institution_id = ${institutionId}`];
    const values: unknown[] = [];

    const ref = (val: unknown) => {
      values.push(val);
      return `$${values.length}`;
    };

    const statusFilter = query.status
      ? `AND a.status = ${ref(query.status)}`
      : `AND a.status IN ('DRAFT','PUBLISHED','CANCELLED','ARCHIVED')`;
    const typeFilter = query.agendaType
      ? `AND a.agenda_type = ${ref(query.agendaType)}`
      : '';

    let dateFilter = '';
    if (query.period === 'today') {
      const today = new Date().toISOString().split('T')[0];
      dateFilter = `AND a.agenda_date = ${ref(today)}`;
    } else if (query.period === 'upcoming') {
      dateFilter = `AND a.agenda_date > ${ref(new Date().toISOString().split('T')[0])}`;
    } else if (query.period === 'past') {
      dateFilter = `AND a.agenda_date < ${ref(new Date().toISOString().split('T')[0])}`;
    }

    const listSql = `
      SELECT a.*, d.name as department_name
      FROM ops.agendas a
      LEFT JOIN core.departments d ON d.id = a.department_id
      WHERE ${where.join(' ')} ${statusFilter} ${typeFilter} ${dateFilter}
      ORDER BY a.agenda_date DESC, a.start_time DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;
    values.push(query.limit ?? 20, (query.page ?? 1) - 1);

    const rows = await this.db.query<{
      id: string;
      title: string;
      description?: string | null;
      agenda_date: string;
      start_time: string;
      end_time: string;
      venue?: string | null;
      agenda_type: string;
      department_id?: string | null;
      committee_id?: string | null;
      committee_event_id?: string | null;
      created_at: string;
      updated_at?: string | null;
      department_name?: string | null;
    }>(listSql);

    const countSql = `
      SELECT COUNT(*)::int as total
      FROM ops.agendas a
      WHERE ${where.join(' ')} ${statusFilter} ${typeFilter} ${dateFilter}
    `;
    const countResult = await this.db.one<{ total: string }>(countSql);
    const total = parseInt(countResult.total, 10);

    return { data: rows, meta: { total, page: query.page ?? 1, limit: query.limit ?? 20 } };
  }

  async findOne(id: string, institutionId: string) {
    const result = await this.db.maybeOne<{
      id: string;
      title: string;
      description?: string | null;
      agenda_date: string;
      start_time: string;
      end_time: string;
      venue?: string | null;
      agenda_type: string;
      department_id?: string | null;
      committee_id?: string | null;
      committee_event_id?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      SELECT a.*, d.name as department_name
      FROM ops.agendas a
      LEFT JOIN core.departments d ON d.id = a.department_id
      WHERE a.id = $1::uuid AND a.institution_id = $2::uuid
    `, [id, institutionId]);

    if (!result) throw new NotFoundException('Agenda not found');
    return result;
  }

  async update(id: string, dto: {
    title?: string;
    description?: string | null;
    agendaDate?: string;
    startTime?: string;
    endTime?: string;
    venue?: string | null;
    agendaType?: string | null;
    departmentId?: string | null;
    committeeId?: string | null;
    committeeEventId?: string | null;
  }, institutionId: string) {
    const existing = await this.findOne(id, institutionId);

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };

    if (dto.title !== undefined) push('title = ?', dto.title);
    if (dto.description !== undefined) push('description = ?', dto.description);
    if (dto.agendaDate !== undefined) push('agenda_date = ?', dto.agendaDate);
    if (dto.startTime !== undefined) push('start_time = ?', dto.startTime);
    if (dto.endTime !== undefined) push('end_time = ?', dto.endTime);
    if (dto.venue !== undefined) push('venue = ?', dto.venue);
    if (dto.agendaType !== undefined) push('agenda_type = ?', dto.agendaType);
    if (dto.departmentId !== undefined) push('department_id = ?', dto.departmentId);
    if (dto.committeeId !== undefined) push('committee_id = ?', dto.committeeId);
    if (dto.committeeEventId !== undefined) push('committee_event_id = ?', dto.committeeEventId);

    if (fields.length === 0) throw new BadRequestException('No fields to update');

    const result = await this.db.one<{
      id: string;
      institution_id: string;
      title: string;
      description?: string | null;
      agenda_date: string;
      start_time: string;
      end_time: string;
      venue?: string | null;
      agenda_type: string;
      department_id?: string | null;
      committee_id?: string | null;
      committee_event_id?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      UPDATE ops.agendas SET ${fields.join(', ')}
        WHERE id = $${values.length + 1} AND institution_id = $${values.length + 2}
        RETURNING *
    `, [...values, id, institutionId]);

    return result;
  }

  async remove(id: string, institutionId: string) {
    await this.findOne(id, institutionId);
    await this.db.query(
      `DELETE FROM ops.agendas WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [id, institutionId],
    );
    return { message: 'Agenda deleted' };
  }

  async publish(id: string, institutionId: string) {
    await this.findOne(id, institutionId);
    const result = await this.db.one(`
      UPDATE ops.agendas SET status = 'PUBLISHED', published_at = NOW(), updated_at = NOW()
        WHERE id = $1::uuid AND institution_id = $2::uuid RETURNING *
    `, [id, institutionId]);
    return result;
  }

  async listTargets(id: string, institutionId: string) {
    const rows = await this.db.query<{
      id: string;
      agenda_id: string;
      target_type: string;
      target_id?: string | null;
      year_of_study?: number | null;
    }>(`
      SELECT at.id, at.agenda_id, at.target_type, at.target_id, at.year_of_study
      FROM ops.agenda_targets at
      WHERE at.agenda_id = $1::uuid AND at.institution_id = $2::uuid
      ORDER BY at.target_type, at.target_id
    `, [id, institutionId]);
    return { data: rows };
  }

  async upsertTarget(id: string, dto: {
    targetType: string;
    targetId?: string | null;
    yearOfStudy?: number | null;
  }, institutionId: string) {
    await this.findOne(id, institutionId);

    const existing = await this.db.maybeOne<{ id: string }>(`
      SELECT id FROM ops.agenda_targets
        WHERE agenda_id = $1::uuid AND target_type = $3::text
          AND institution_id = $4::uuid
        ORDER BY created_at DESC LIMIT 1
    `, [id, institutionId, dto.targetType]);

    if (existing) {
      await this.db.one(`
        UPDATE ops.agenda_targets
           SET target_id = $1::uuid, year_of_study = $2::integer
         WHERE id = $3::uuid
        RETURNING *
      `, [dto.targetId || null, dto.yearOfStudy, existing.id]);
    } else {
      await this.db.one(`
        INSERT INTO ops.agenda_targets (id, agenda_id, target_type, target_id, institution_id, year_of_study)
        VALUES ($1::uuid, $2::uuid, $3::text, $4::uuid, $5::uuid, $6::integer)
      `, [uuidv4(), id, dto.targetType, dto.targetId || null, institutionId, dto.yearOfStudy ?? null]);
    }
    return { message: 'Target updated' };
  }

  async removeTarget(id: string, targetType: string, targetId: string, institutionId: string) {
    await this.findOne(id, institutionId);
    await this.db.query(`
      DELETE FROM ops.agenda_targets
        WHERE agenda_id = $1::uuid
          AND target_type = $2::text
          AND target_id = $3::uuid
          AND institution_id = $4::uuid
    `, [id, targetType, targetId, institutionId]);
    return { message: 'Target removed' };
  }
}
