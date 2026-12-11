import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';

export interface AttendanceReportFilters {
  agendaId?: string;
  startDate?: string;
  endDate?: string;
  departmentId?: string;
}

/**
 * Attendance reporting ported from att-app-smce (`ReportsService`), adapted
 * to the Selaura schema (records hang off `ops.attendance_sessions`).
 */
@Injectable()
export class OpsReportsService {
  constructor(private readonly db: DatabaseService) {}

  async getAttendanceReport(
    institutionId: string,
    filters: AttendanceReportFilters,
  ) {
    const where: string[] = ['ar.institution_id = $1::uuid'];
    const params: unknown[] = [institutionId];
    const ref = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };

    if (filters.agendaId) {
      where.push(`s.agenda_id = ${ref(filters.agendaId)}::uuid`);
    }
    if (filters.startDate) {
      where.push(`a.agenda_date >= ${ref(filters.startDate)}::date`);
    }
    if (filters.endDate) {
      where.push(`a.agenda_date <= ${ref(filters.endDate)}::date`);
    }
    if (filters.departmentId) {
      where.push(`m.department_id = ${ref(filters.departmentId)}::uuid`);
    }

    const result = await this.db.query<any>(
      `SELECT
         a.id AS agenda_id,
         a.title,
         a.agenda_date,
         a.start_time,
         a.end_time,
         a.venue,
         COUNT(ar.id) AS present_count,
         (SELECT COUNT(*) FROM core.institution_memberships mu
           JOIN core.accounts au ON au.id = mu.account_id
           WHERE mu.status = 'active' AND au.status = 'active'
             AND mu.institution_id = a.institution_id
             AND mu.account_id <> a.created_by
             AND (
               NOT EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = a.id)
               OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = a.id AND at.target_type = 'ALL')
               OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = a.id AND at.target_type = 'DEPARTMENT' AND at.target_id = mu.department_id)
               OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = a.id AND at.target_type IN ('DESIGNATION', 'ROLE') AND at.target_id = mu.designation_id)
               OR EXISTS (SELECT 1 FROM ops.agenda_targets at
                          JOIN core.committee_users cu ON cu.committee_id = at.target_id AND cu.account_id = mu.account_id
                          WHERE at.agenda_id = a.id AND at.target_type = 'COMMITTEE')
               OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = a.id AND at.target_type = 'INDIVIDUAL' AND at.target_id = mu.account_id)
               OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = a.id AND at.target_type = 'CLASS'
                          AND (at.target_id = mu.cohort_id
                               OR (at.target_id IS NULL AND at.year_of_study IS NOT NULL AND at.year_of_study = mu.year_of_study)))
             )) AS expected_count,
         json_agg(json_build_object(
           'userId', u.id,
           'name', u.full_name,
           'email', u.email,
           'barcodeValue', ar.barcode_value,
           'markedAt', ar.marked_at,
           'method', ar.method,
           'department', d.name
         ) ORDER BY ar.marked_at) FILTER (WHERE ar.id IS NOT NULL) AS attendees
       FROM ops.agendas a
       JOIN ops.attendance_sessions s ON s.agenda_id = a.id
       LEFT JOIN ops.attendance_records ar ON ar.session_id = s.id
       LEFT JOIN core.accounts u ON u.id = ar.account_id
       LEFT JOIN core.institution_memberships m
              ON m.account_id = ar.account_id AND m.institution_id = ar.institution_id
       LEFT JOIN core.departments d ON d.id = m.department_id
       WHERE ${where.join(' AND ')}
       GROUP BY a.id
       ORDER BY a.agenda_date DESC`,
      params,
    );
    return result.rows;
  }

  async exportAttendanceCsv(
    institutionId: string,
    agendaId?: string,
  ): Promise<string> {
    const rows = await this.getAttendanceReport(institutionId, { agendaId });
    const lines: string[] = [
      'Agenda Title,Date,Venue,Member Name,Email,Barcode,Marked At,Method',
    ];

    const esc = (v: unknown) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;

    for (const row of rows) {
      if (row.attendees) {
        for (const attendee of row.attendees) {
          lines.push(
            [
              esc(row.title),
              esc(row.agenda_date),
              esc(row.venue || ''),
              esc(attendee.name),
              esc(attendee.email),
              esc(attendee.barcodeValue),
              esc(attendee.markedAt),
              esc(attendee.method),
            ].join(','),
          );
        }
      }
    }

    return lines.join('\n');
  }
}
