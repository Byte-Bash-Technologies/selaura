import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { OpenRouterService, OpenRouterMessage } from './openrouter.service';
import { DutyAllocatorService } from './duty-allocator.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { CAPABILITIES } from '../../common/capabilities';

export interface ChatQueryInput {
  query: string;
  history?: { role: 'user' | 'assistant' | 'system'; content: string }[];
}

const SCHEMA_DOC = `DATABASE SCHEMA (PostgreSQL, schemas core/ops):
- core.accounts: id (uuid), full_name (text), email (text), status ('active'|'suspended')
- core.institution_memberships: id (uuid), institution_id (uuid), account_id (uuid), persona ('teaching_staff'|'non_teaching_staff'|'student'), department_id (uuid), designation_id (uuid), cohort_id (uuid), barcode_value (text), status ('active'|'pending'|'rejected'|'suspended'), year_of_study (int)
- core.departments: id (uuid), institution_id (uuid), name (text), code (text e.g. 'AI','CS','EC','EE','MECH','CIVIL','IT'), hod_account_id (uuid), is_active (boolean)
- core.designations: id (uuid), institution_id (uuid), code (text: 'PRINCIPAL','HOD','DEAN','FACULTY','ACCOUNTS',...), name (text: 'Principal','Assistant Professor',...), level_hierarchy (int: 1=highest)
- core.committees: id (uuid), institution_id (uuid), name (text), code (text), head_account_id (uuid), event_series (text), meeting_count (int), requires_department (boolean)
- core.committee_users: committee_id (uuid), account_id (uuid), role (text), sort_order (int)
- ops.agendas: id (uuid), institution_id (uuid), title (text), agenda_date (date), start_time (time), end_time (time), venue (text), status ('DRAFT'|'PUBLISHED'|'CANCELLED'|'ARCHIVED'), committee_event_id (text), agenda_type (text), department_id (uuid), committee_id (uuid), created_by (uuid)
- ops.attendance_sessions: id (uuid), institution_id (uuid), session_type ('EVENT'|'CLASS_SESSION'), agenda_id (uuid), session_date (date), status ('OPEN'|'CLOSED'|'CANCELLED')
- ops.attendance_records: id (uuid), institution_id (uuid), session_id (uuid), account_id (uuid), marked_by (uuid), marked_at (timestamptz), method ('BARCODE'|'QR'|'MANUAL'), barcode_value (text)
- ops.salary_cycles: id (uuid), institution_id (uuid), department_id (uuid), month (date), title (text), status ('DRAFT'|'PUBLISHED'|'LOCKED')
- ops.salary_entries: id (uuid), cycle_id (uuid), institution_id (uuid), account_id (uuid), total_salary (numeric), net_salary (numeric), pf (numeric), status ('PENDING'|'APPROVED'), is_published (boolean)
- ops.exam_halls: id (uuid), institution_id (uuid), room_code (text), block_name (text), capacity (int)
- ops.exam_schedules: id (uuid), institution_id (uuid), title (text), exam_date (date), start_time, end_time, is_published (boolean)
- ops.exam_duty_allotments: id (uuid), institution_id (uuid), schedule_id (uuid), hall_id (uuid), account_id (uuid), duty_role ('CHIEF'|'INVIGILATOR'|'RELIEF'), status (text)`;

function buildSystemPrompt(institutionId: string, institutionName: string) {
  return `You are the AI Campus Copilot & Analytics Engine for ${institutionName}.
You generate SQL queries or exam duty allocation models for college authorities (Principal, Dean, HOD, COE).

${SCHEMA_DOC}

TENANCY RULE (mandatory, enforced server-side):
- EVERY query MUST filter each tenant table with: institution_id = '${institutionId}'
- Never return rows from any other institution. If a join lacks institution_id, add it.
- Never reference core.staff_hr_profiles, auth.*, or columns aadhaar_number / pan_number.

IMPORTANT RULES:
1. EXAM DUTY ALLOCATION INTENT:
   If the user asks to assign, allocate, or schedule staff for exam invigilation duty, timetable duty, or hall duties:
   Set "is_duty_allocation": true, "is_circular": false, "sql": null, "circular_data": null
   Set "duty_params": { "exam_dept": "<target dept>", "source_dept": "<dept to take staff from>", "count": <number, default 5>, "session": "<e.g. 'FN (10:00 AM – 01:00 PM)'>", "date": "<e.g. 'Tomorrow' or specific date>" }

2. CIRCULAR / NOTICE CREATION INTENT:
   If the user asks to create, draft, or announce a circular, notice, or meeting notice:
   Set "is_circular": true, "is_duty_allocation": false, "sql": null, "duty_params": null
   Set "circular_data": { "ref_no": "...", "title": "...", "salutation": "Sir / Madam,", "body": "...", "date": "<DD.MM.YYYY>", "dateTime": "...", "venue": "...", "meetingNumber": "...", "items": [{ "text": "...", "subItems": ["..."], "presenter": "..." }], "signature": "Principal" }

3. GENERAL ANALYTICS & SQL QUERIES:
   Set "is_duty_allocation": false, "is_circular": false, "duty_params": null, "circular_data": null
   Provide "sql": A valid, safe, read-only PostgreSQL SELECT query that includes the mandatory institution_id = '${institutionId}' filter on every tenant table.
   - For department matching, use ILIKE: e.g. (d.name ILIKE '%Artificial Intelligence%' OR d.code = 'AI').
   - Always ensure LIMIT 100 unless aggregating with COUNT/SUM.
   - Only return columns with clear aliases (e.g. SELECT d.name AS department_name, count(m.id) AS staff_count).

OUTPUT FORMAT: Strictly return a JSON object with:
{ "is_duty_allocation": boolean, "is_circular": boolean, "duty_params": object | null, "circular_data": object | null, "sql": string | null, "explanation": string }`;
}

/**
 * AI campus copilot ported from att-app-smce (`AiReportsService`), hardened:
 * the prompt is tenant-scoped, generated SQL is validated to be read-only
 * AND to carry the caller's institution filter, payroll PII tables are
 * blocked unless the caller holds payroll.export, and no API key is
 * hardcoded.
 */
@Injectable()
export class OpsCopilotService {
  private readonly logger = new Logger(OpsCopilotService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly openRouter: OpenRouterService,
    private readonly dutyAllocator: DutyAllocatorService,
  ) {}

  async processQuery(dto: ChatQueryInput, user: AuthUser): Promise<any> {
    const rawQuery = dto.query?.trim();
    if (!rawQuery) {
      throw new BadRequestException('Query text is required');
    }
    if (!user.institutionId) {
      throw new BadRequestException(
        'Select an institution before using the copilot',
      );
    }

    const messages: OpenRouterMessage[] = [
      ...(dto.history || []).map((h) => ({
        role: h.role,
        content: h.content,
      })),
      { role: 'user', content: rawQuery },
    ];

    let aiResult: any;
    try {
      aiResult = await this.openRouter.generateJsonCompletion(
        messages,
        buildSystemPrompt(user.institutionId, user.institutionName || 'the institution'),
      );
    } catch (err: any) {
      this.logger.error(`AI completion failed: ${err.message}`);
      throw new BadRequestException(
        `AI Assistant could not process this request: ${err.message}`,
      );
    }

    // 1. Duty allocation
    if (aiResult.is_duty_allocation) {
      return this.dutyAllocator.allocate(aiResult.duty_params || {}, user);
    }

    // 2. Circular draft
    if (aiResult.is_circular && aiResult.circular_data) {
      const circ = aiResult.circular_data;
      const headers = [
        'S.No',
        'Agenda Item / Action Point',
        'Presenter / Responsibility',
      ];
      const rows = (circ.items || []).map((it: any, idx: number) => {
        const subText = it.subItems?.length
          ? ` (${it.subItems.join(', ')})`
          : '';
        return [
          idx + 1,
          `${it.text || ''}${subText}`,
          it.presenter || 'Principal',
        ];
      });
      const prefix =
        (user.institutionSettings as any)?.documentPrefix?.trim() || 'CIR';
      return {
        type: 'circular_draft',
        is_circular: true,
        explanation:
          aiResult.explanation ||
          `Generated official circular for **${circ.title}** scheduled on **${circ.dateTime || circ.date}** at **${circ.venue}**.`,
        circular: {
          ...circ,
          institution: user.institutionName || 'Institution',
          eventCode:
            circ.ref_no || `${prefix}/CIR/${new Date().getFullYear()}/01`,
        },
        table: { headers, rows },
      };
    }

    // 3. SQL report
    const sql = aiResult.sql?.trim();
    if (!sql) {
      return {
        type: 'text_response',
        explanation:
          aiResult.explanation ||
          'I could not generate a direct database query for this request. Please clarify your prompt.',
        table: null,
        sql: null,
      };
    }

    this.validateSql(sql, user);

    let queryRows: any[] = [];
    try {
      const result = await this.db.query(sql);
      queryRows = result.rows.slice(0, 100);
    } catch (dbErr: any) {
      this.logger.error(
        `Failed to execute generated SQL [${sql}]: ${dbErr.message}`,
      );
      return {
        type: 'query_error',
        explanation: `Query syntax could not be resolved directly: ${dbErr.message}`,
        sql,
        table: null,
      };
    }

    const headers =
      queryRows.length > 0
        ? Object.keys(queryRows[0]).map((k) => this.formatColumnHeader(k))
        : [];
    const rows = queryRows.map((r) =>
      Object.values(r).map((val) =>
        val === null || val === undefined ? '—' : String(val),
      ),
    );

    return {
      type: 'sql_report',
      explanation:
        aiResult.explanation ||
        `Retrieved ${rows.length} record${rows.length === 1 ? '' : 's'} matching your request.`,
      sql,
      record_count: rows.length,
      table: { headers, rows },
    };
  }

  /**
   * Read-only + tenant-scope validation for model-generated SQL:
   * SELECT/WITH only, no write/DDL keywords, the caller's institution UUID
   * must appear as a filter literal, and payroll PII requires the export
   * capability.
   */
  validateSql(sql: string, user: AuthUser): void {
    const cleaned = sql.replace(/\s+/g, ' ').trim();
    const upper = cleaned.toUpperCase();

    if (!upper.startsWith('SELECT') && !upper.startsWith('WITH')) {
      throw new BadRequestException(
        'Security violation: Only SELECT queries are permitted.',
      );
    }

    const forbiddenWords = [
      'INSERT ',
      'UPDATE ',
      'DELETE ',
      'DROP ',
      'ALTER ',
      'TRUNCATE ',
      'GRANT ',
      'REVOKE ',
      'EXECUTE ',
      'CREATE ',
      'COPY ',
      'CALL ',
    ];
    for (const forbidden of forbiddenWords) {
      if (upper.includes(forbidden)) {
        throw new BadRequestException(
          `Security violation: ${forbidden.trim()} statement detected.`,
        );
      }
    }
    if (cleaned.includes(';')) {
      // Single-statement only (a trailing semicolon is tolerated).
      const withoutTrailing = cleaned.replace(/;\s*$/, '');
      if (withoutTrailing.includes(';')) {
        throw new BadRequestException(
          'Security violation: multiple statements are not permitted.',
        );
      }
    }

    if (
      upper.includes('STAFF_HR_PROFILES') ||
      upper.includes('AADHAAR') ||
      upper.includes('PAN_NUMBER')
    ) {
      const canExport =
        user.isPlatformAdmin ||
        (user.capabilities ?? []).includes(CAPABILITIES.PAYROLL_EXPORT);
      if (!canExport) {
        throw new BadRequestException(
          'Security violation: payroll PII is not accessible to the copilot with your permissions.',
        );
      }
    }
    if (upper.includes('AUTH.') || upper.includes('PG_')) {
      throw new BadRequestException(
        'Security violation: system/auth schemas are not accessible.',
      );
    }

    if (!user.institutionId || !cleaned.includes(user.institutionId)) {
      throw new BadRequestException(
        'Security violation: query must be scoped to your institution.',
      );
    }
  }

  private formatColumnHeader(key: string): string {
    return key
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }
}
