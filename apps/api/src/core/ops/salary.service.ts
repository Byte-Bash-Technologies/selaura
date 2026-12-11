import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { CAPABILITIES } from '../../common/capabilities';
import { v4 as uuidv4 } from 'uuid';

function firstOfMonth(input: string): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestException('Invalid month date');
  }
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

function num(v: any, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export interface SalaryEntryInput {
  accountId?: string;
  /** Legacy SMCE alias for accountId. */
  userId?: string;
  designationSnapshot?: string;
  bankAccountNo?: string;
  scaleOfPay?: string;
  basicPay?: number;
  da?: number;
  hra?: number;
  ma?: number;
  totalSalary?: number;
  pf?: number;
  otherDeduction?: number;
  pTax?: number;
  specialPay?: number;
  netSalary?: number;
}

@Injectable()
export class OpsSalaryService {
  private readonly logger = new Logger(OpsSalaryService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly supabase: SupabaseService,
  ) {}

  // ─── Actors (ported from SMCE SalaryService) ─────────────────────────────
  // Accounts owns sheet issue; the Principal keeps override. The canonical
  // capability `payroll.cycle.manage` is accepted as equivalent.

  private isPrincipalLike(user: AuthUser): boolean {
    return (
      user.designationCode === 'PRINCIPAL' ||
      user.designationName === 'PRINCIPAL' ||
      user.roleName === 'PRINCIPAL'
    );
  }

  private isAccounts(user: AuthUser): boolean {
    return (
      user.designationCode === 'ACCOUNTS' ||
      user.designationCode === 'ACCOUNTS_MANAGER' ||
      user.designationName === 'ACCOUNTS' ||
      user.designationName === 'ACCOUNTS_MANAGER'
    );
  }

  private canIssueSheets(user: AuthUser): boolean {
    return (
      this.isPrincipalLike(user) ||
      this.isAccounts(user) ||
      (user.capabilities ?? []).includes(CAPABILITIES.PAYROLL_CYCLE_MANAGE) ||
      (user.permissions ?? []).includes('SALARY_MANAGE')
    );
  }

  private async signatureUrlFor(key: string | null): Promise<string | null> {
    if (!key) return null;
    try {
      return await this.supabase.createSignedDownload(
        this.supabase.signaturesBucket(),
        key,
        900,
      );
    } catch {
      return null;
    }
  }

  private computeTotals(e: SalaryEntryInput) {
    const basic = num(e.basicPay);
    const da = num(e.da);
    const hra = num(e.hra);
    const ma = num(e.ma);
    const special = num(e.specialPay);
    const pf = num(e.pf);
    const other = num(e.otherDeduction);
    const ptax = num(e.pTax);
    const total = e.totalSalary != null ? num(e.totalSalary) : basic + da + hra + ma;
    const net =
      e.netSalary != null ? num(e.netSalary) : total + special - pf - other - ptax;
    return { basic, da, hra, ma, special, pf, other, ptax, total, net };
  }

  /** Resolve an account id (membership id accepted as fallback). */
  private async resolveAccountId(
    id: string,
    institutionId: string,
  ): Promise<string | null> {
    const row = await this.db.maybeOne<any>(
      `SELECT account_id FROM core.institution_memberships
        WHERE institution_id = $2::uuid AND (account_id = $1::uuid OR id = $1::uuid)
        LIMIT 1`,
      [id, institutionId],
    );
    return row?.account_id ?? null;
  }

  async createCycle(dto: {
    institutionId: string;
    departmentId?: string | null;
    month: string; // YYYY-MM-01
    title: string;
    status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
    createdBy?: string | null;
  }) {
    const month = firstOfMonth(dto.month);

    // validate department if provided
    if (dto.departmentId) {
      const dept = await this.db.maybeOne(
        `SELECT id FROM core.departments WHERE id = $1::uuid AND institution_id = $2::uuid`,
        [dto.departmentId, dto.institutionId],
      );
      if (!dept) throw new BadRequestException('Department not found in this institution');
    }

    try {
      const result = await this.db.one<any>(
        `INSERT INTO ops.salary_cycles
           (id, institution_id, department_id, month, title, status, created_by)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, $5::text, $6::text, $7::uuid)
         RETURNING *`,
        [
          uuidv4(),
          dto.institutionId,
          dto.departmentId || null,
          new Date(month),
          dto.title,
          dto.status ?? 'DRAFT',
          dto.createdBy || null,
        ],
      );
      await this.audit.record({
        institutionId: dto.institutionId,
        actorAccountId: dto.createdBy || null,
        action: 'SALARY_CYCLE_CREATED',
        entityType: 'salary_cycle',
        entityId: result.id,
        metadata: { month, departmentId: dto.departmentId || null },
      });
      return result;
    } catch (e: any) {
      if (e?.code === '23505') {
        throw new BadRequestException(
          'A cycle already exists for this department + month',
        );
      }
      throw e;
    }
  }

  /** Create one DRAFT cycle per department (SMCE bulk sheet creation). */
  async createCyclesBulk(
    dto: {
      institutionId: string;
      month: string;
      departmentIds: string[];
      title?: string;
      createdBy?: string | null;
    },
    user: AuthUser,
  ) {
    if (!this.canIssueSheets(user)) {
      throw new ForbiddenException(
        'Only Accounts or the Principal can start salary sheets',
      );
    }
    const month = firstOfMonth(dto.month);
    const ids = [
      ...new Set((dto.departmentIds || []).map((id) => String(id).trim()).filter(Boolean)),
    ];
    if (ids.length === 0) {
      throw new BadRequestException('Select at least one department');
    }
    if (ids.length > 100) {
      throw new BadRequestException('Select up to 100 departments at once');
    }

    const depts = await this.db.query<any>(
      `SELECT id, name FROM core.departments
        WHERE id = ANY($1::uuid[]) AND institution_id = $2::uuid AND is_active = true`,
      [ids, dto.institutionId],
    );
    const deptMap = new Map(depts.rows.map((d: any) => [d.id, d]));
    if (ids.some((id) => !deptMap.has(id))) {
      throw new BadRequestException(
        'One or more departments are not in this organisation',
      );
    }

    const created: any[] = [];
    const existing: any[] = [];
    for (const deptId of ids) {
      const dept = deptMap.get(deptId);
      const title = dept?.name
        ? `Salary — ${dept.name} — ${month.slice(0, 7)}`
        : dto.title?.trim() || `Salary — ${month.slice(0, 7)}`;
      try {
        const row = await this.db.one<any>(
          `INSERT INTO ops.salary_cycles
             (id, institution_id, department_id, month, title, status, created_by)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, $5::text, 'DRAFT', $6::uuid)
           RETURNING *`,
          [
            uuidv4(),
            dto.institutionId,
            deptId,
            new Date(month),
            title,
            dto.createdBy || user.id,
          ],
        );
        created.push({ ...row, department_name: dept?.name || null });
        await this.audit.record({
          institutionId: dto.institutionId,
          actorAccountId: dto.createdBy || user.id,
          action: 'SALARY_CYCLE_CREATED',
          entityType: 'salary_cycle',
          entityId: row.id,
          metadata: { month, departmentId: deptId, bulk: true },
        });
      } catch (e: any) {
        if (e?.code === '23505') {
          const ex = await this.db.maybeOne<any>(
            `SELECT sc.*, d.name AS department_name FROM ops.salary_cycles sc
              LEFT JOIN core.departments d ON d.id = sc.department_id
              WHERE sc.institution_id = $1::uuid AND sc.department_id = $2::uuid AND sc.month = $3::date LIMIT 1`,
            [dto.institutionId, deptId, new Date(month)],
          );
          if (ex) existing.push(ex);
          continue;
        }
        throw e;
      }
    }

    return {
      cycles: [...created, ...existing],
      created,
      existing,
      createdCount: created.length,
      existingCount: existing.length,
    };
  }

  async findAllCycles(query: {
    institutionId: string;
    departmentId?: string;
    status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
    page?: number;
    limit?: number;
  }) {
    const { institutionId } = query;
    const where: string[] = ['i.id = c.institution_id'];
    const values: unknown[] = [institutionId];
    const ref = (val: unknown) => {
      values.push(val);
      return `$${values.length}`;
    };

    if (query.departmentId) {
      where.push(`c.department_id = ${ref(query.departmentId)}`);
    }
    if (query.status) {
      where.push(`c.status = ${ref(query.status)}`);
    }

    const sql = `
      SELECT c.*, d.name as department_name
      FROM ops.salary_cycles c
      LEFT JOIN core.departments d ON d.id = c.department_id
      WHERE ${where.join(' AND ')}
      ORDER BY c.month DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;
    values.push(query.limit ?? 20, (query.page ?? 1) - 1);

    const rows = await this.db.query<{
      id: string;
      institution_id: string;
      department_id?: string | null;
      month: string;
      title: string;
      status: string;
      created_by?: string | null;
      created_at: string;
      updated_at?: string | null;
      department_name?: string | null;
    }>(sql);

    const countSql = `
      SELECT COUNT(*)::int as total
      FROM ops.salary_cycles c
      WHERE ${where.join(' AND ')}
    `;
    const countResult = await this.db.one<{ total: string }>(countSql);
    const total = parseInt(countResult.total, 10);

    return { data: rows, meta: { total, page: query.page ?? 1, limit: query.limit ?? 20 } };
  }

  async findOneCycle(id: string, institutionId: string) {
    const result = await this.db.maybeOne<{
      id: string;
      institution_id: string;
      department_id?: string | null;
      month: string;
      title: string;
      status: string;
      created_by?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      SELECT c.*, d.name as department_name
      FROM ops.salary_cycles c
      LEFT JOIN core.departments d ON d.id = c.department_id
      WHERE c.id = $1::uuid AND c.institution_id = $2::uuid
    `, [id, institutionId]);

    if (!result) throw new NotFoundException('Salary cycle not found');
    return result;
  }

  async updateCycle(
    id: string,
    dto: {
      title?: string;
      departmentId?: string | null;
      status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
      month?: string;
    },
    user: AuthUser,
  ) {
    if (!this.canIssueSheets(user)) {
      throw new ForbiddenException(
        'Only Accounts or the Principal can publish or manage sheets',
      );
    }
    const institutionId = user.institutionId!;
    const cycle = await this.findOneCycle(id, institutionId);
    if (cycle.status === 'LOCKED') {
      throw new ForbiddenException('Locked cycles cannot be edited');
    }

    const month = dto.month ? firstOfMonth(dto.month) : undefined;
    const status = dto.status || cycle.status;

    // Legal transitions: DRAFT ↔ PUBLISHED → LOCKED (no unlock).
    if (
      cycle.status !== status &&
      !(cycle.status === 'DRAFT' && status === 'PUBLISHED') &&
      !(cycle.status === 'PUBLISHED' && status === 'DRAFT') &&
      status !== 'LOCKED'
    ) {
      throw new BadRequestException(
        `Cannot move cycle from ${cycle.status} to ${status}`,
      );
    }

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };

    if (dto.title !== undefined) push('title = ?', dto.title);
    if (dto.departmentId !== undefined) push('department_id = ?', dto.departmentId);
    if (status !== undefined) push('status = ?', status);
    if (month !== undefined) push('month = ?', new Date(month));

    if (fields.length === 0) throw new BadRequestException('No fields to update');

    const result = await this.db.one<any>(`
      UPDATE ops.salary_cycles SET ${fields.join(', ')}
        WHERE id = $${values.length + 1} AND institution_id = $${values.length + 2}
        RETURNING *
    `, [...values, id, institutionId]);

    // Publishing the cycle makes every staff slip visible; unpublishing
    // back to draft hides everything again (per-entry flags cleared).
    if (cycle.status !== status && status === 'PUBLISHED') {
      await this.db.query(
        `UPDATE ops.salary_entries SET is_published = true, published_at = NOW(), updated_at = NOW()
          WHERE cycle_id = $1::uuid`,
        [id],
      );
    } else if (cycle.status !== status && status === 'DRAFT') {
      await this.db.query(
        `UPDATE ops.salary_entries SET is_published = false, published_at = NULL, updated_at = NOW()
          WHERE cycle_id = $1::uuid`,
        [id],
      );
    }

    await this.audit.record({
      institutionId,
      actorAccountId: user.id,
      action:
        status === 'PUBLISHED'
          ? 'SALARY_CYCLE_PUBLISHED'
          : status === 'LOCKED'
            ? 'SALARY_CYCLE_LOCKED'
            : 'SALARY_CYCLE_CREATED',
      entityType: 'salary_cycle',
      entityId: id,
      metadata: { status },
    });

    return result;
  }

  async removeCycle(id: string, institutionId: string) {
    await this.findOneCycle(id, institutionId);
    await this.db.query(
      `DELETE FROM ops.salary_cycles WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [id, institutionId],
    );
    return { message: 'Salary cycle deleted' };
  }

  /**
   * Create-or-update one salary entry (SMCE upsert semantics): totals are
   * computed from components when omitted, edited approved rows revert to
   * PENDING, and saving inside a PUBLISHED sheet republishes just that row.
   */
  async upsertEntry(
    cycleId: string,
    input: SalaryEntryInput,
    user: AuthUser,
  ): Promise<any> {
    const institutionId = user.institutionId!;
    const cycle: any = await this.db.maybeOne(
      `SELECT * FROM ops.salary_cycles WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [cycleId, institutionId],
    );
    if (!cycle) throw new NotFoundException('Salary cycle not found');
    if (cycle.status === 'LOCKED') {
      throw new ForbiddenException('Locked cycles cannot be edited');
    }
    if (!this.canIssueSheets(user)) {
      throw new ForbiddenException(
        'Only Accounts or the Principal can manage salary sheets',
      );
    }

    const rawId = input.accountId || input.userId;
    if (!rawId) throw new BadRequestException('accountId is required');
    const accountId = await this.resolveAccountId(rawId, institutionId);
    if (!accountId) {
      throw new NotFoundException('Employee not found in your institution');
    }

    const member = await this.db.maybeOne<any>(
      `SELECT m.account_id, m.department_id, des.name AS designation_name
       FROM core.institution_memberships m
       LEFT JOIN core.designations des ON des.id = m.designation_id
       WHERE m.account_id = $1::uuid AND m.institution_id = $2::uuid AND m.status = 'active'`,
      [accountId, institutionId],
    );
    if (!member) {
      throw new NotFoundException('Employee not found in your institution');
    }
    // Department cycles only accept members of that department.
    if (cycle.department_id && member.department_id !== cycle.department_id) {
      throw new BadRequestException(
        'Employee is not in this cycle department',
      );
    }

    const t = this.computeTotals(input);
    const designation =
      input.designationSnapshot || member.designation_name || null;

    const row = await this.db.one<any>(
      `INSERT INTO ops.salary_entries
         (id, cycle_id, institution_id, account_id, designation_snapshot,
          bank_account_no, scale_of_pay, basic_pay, da, hra, ma,
          total_salary, pf, other_deduction, p_tax, special_pay, net_salary, status)
       VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::text,$6::text,$7::text,
          $8::numeric,$9::numeric,$10::numeric,$11::numeric,$12::numeric,
          $13::numeric,$14::numeric,$15::numeric,$16::numeric,$17::numeric,'PENDING')
       ON CONFLICT (cycle_id, account_id) DO UPDATE SET
         designation_snapshot = EXCLUDED.designation_snapshot,
         bank_account_no = EXCLUDED.bank_account_no,
         scale_of_pay = EXCLUDED.scale_of_pay,
         basic_pay = EXCLUDED.basic_pay, da = EXCLUDED.da, hra = EXCLUDED.hra,
         ma = EXCLUDED.ma, total_salary = EXCLUDED.total_salary,
         pf = EXCLUDED.pf, other_deduction = EXCLUDED.other_deduction,
         p_tax = EXCLUDED.p_tax, special_pay = EXCLUDED.special_pay,
         net_salary = EXCLUDED.net_salary, updated_at = NOW()
       RETURNING *`,
      [
        uuidv4(),
        cycleId,
        institutionId,
        accountId,
        designation,
        input.bankAccountNo || null,
        input.scaleOfPay || null,
        t.basic, t.da, t.hra, t.ma, t.total, t.pf, t.other, t.ptax, t.special, t.net,
      ],
    );

    // In a published sheet the saved row stays live for that staff member.
    if (cycle.status === 'PUBLISHED') {
      await this.db.query(
        `UPDATE ops.salary_entries
          SET is_published = true, published_at = NOW(), updated_at = NOW()
          WHERE id = $1::uuid`,
        [row.id],
      );
      row.is_published = true;
    }

    // Approved entries revert to PENDING when figures change after approval.
    await this.db.query(
      `UPDATE ops.salary_entries SET status = 'PENDING', approved_at = NULL
        WHERE id = $1::uuid AND status = 'APPROVED'`,
      [row.id],
    );

    await this.audit.record({
      institutionId,
      actorAccountId: user.id,
      action: 'SALARY_ENTRY_UPSERTED',
      entityType: 'salary_entry',
      entityId: row.id,
      metadata: { cycleId, userId: accountId, net: t.net },
    });

    return row;
  }

  /** Backward-compatible wrapper used by the cycles controller. */
  async createEntry(
    dto: SalaryEntryInput & {
      cycleId: string;
      institutionId: string;
      status?: 'PENDING' | 'APPROVED';
      approvedAt?: string | null;
      approvedBy?: string | null;
    },
    user: AuthUser,
  ) {
    const row = await this.upsertEntry(dto.cycleId, dto, user);
    return row;
  }

  async findAllEntries(query: {
    institutionId: string;
    cycleId?: string;
    accountId?: string;
    status?: 'PENDING' | 'APPROVED';
    page?: number;
    limit?: number;
  }) {
    const { institutionId } = query;
    const where: string[] = ['i.id = e.institution_id'];
    const values: unknown[] = [institutionId];
    const ref = (val: unknown) => {
      values.push(val);
      return `$${values.length}`;
    };

    if (query.cycleId) {
      where.push(`e.cycle_id = ${ref(query.cycleId)}`);
    }
    if (query.accountId) {
      where.push(`e.account_id = ${ref(query.accountId)}`);
    }
    if (query.status) {
      where.push(`e.status = ${ref(query.status)}`);
    }

    const sql = `
      SELECT e.*, d.name as department_name, ac.full_name as account_name
      FROM ops.salary_entries e
      LEFT JOIN core.institution_memberships m ON m.account_id = e.account_id AND m.institution_id = e.institution_id
      LEFT JOIN core.departments d ON d.id = m.department_id
      LEFT JOIN core.accounts ac ON ac.id = e.account_id
      WHERE ${where.join(' AND ')}
      ORDER BY e.created_at DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;
    values.push(query.limit ?? 20, (query.page ?? 1) - 1);

    const rows = await this.db.query<{
      id: string;
      institution_id: string;
      cycle_id?: string | null;
      account_id?: string | null;
      designation_snapshot?: string | null;
      bank_account_no?: string | null;
      scale_of_pay?: number | null;
      basic_pay?: number | null;
      da?: number | null;
      hra?: number | null;
      ma?: number | null;
      total_salary?: number | null;
      pf?: number | null;
      other_deduction?: number | null;
      p_tax?: number | null;
      special_pay?: number | null;
      net_salary?: number | null;
      status?: string | null;
      approved_at?: string | null;
      approved_by?: string | null;
      created_at: string;
      updated_at?: string | null;
      department_name?: string | null;
      account_name?: string | null;
    }>(sql);

    const countSql = `
      SELECT COUNT(*)::int as total
      FROM ops.salary_entries e
      WHERE ${where.join(' AND ')}
    `;
    const countResult = await this.db.one<{ total: string }>(countSql);
    const total = parseInt(countResult.total, 10);

    return { data: rows, meta: { total, page: query.page ?? 1, limit: query.limit ?? 20 } };
  }

  async findOneEntry(id: string, institutionId: string) {
    const result = await this.db.maybeOne<{
      id: string;
      institution_id: string;
      cycle_id?: string | null;
      account_id?: string | null;
      designation_snapshot?: string | null;
      bank_account_no?: string | null;
      scale_of_pay?: number | null;
      basic_pay?: number | null;
      da?: number | null;
      hra?: number | null;
      ma?: number | null;
      total_salary?: number | null;
      pf?: number | null;
      other_deduction?: number | null;
      p_tax?: number | null;
      special_pay?: number | null;
      net_salary?: number | null;
      status?: string | null;
      approved_at?: string | null;
      approved_by?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      SELECT e.*, d.name as department_name, ac.full_name as account_name
      FROM ops.salary_entries e
      LEFT JOIN core.institution_memberships m ON m.account_id = e.account_id AND m.institution_id = e.institution_id
      LEFT JOIN core.departments d ON d.id = m.department_id
      LEFT JOIN core.accounts ac ON ac.id = e.account_id
      WHERE e.id = $1::uuid AND e.institution_id = $2::uuid
    `, [id, institutionId]);

    if (!result) throw new NotFoundException('Salary entry not found');
    return result;
  }

  async updateEntry(
    id: string,
    dto: {
      designationSnapshot?: string | null;
      bankAccountNo?: string | null;
      scaleOfPay?: string | null;
      basicPay?: number;
      da?: number;
      hra?: number;
      ma?: number;
      totalSalary?: number;
      pf?: number;
      otherDeduction?: number;
      pTax?: number;
      specialPay?: number;
      netSalary?: number;
      status?: 'PENDING' | 'APPROVED';
      approvedAt?: string | null;
      approvedBy?: string | null;
    },
    institutionId: string,
  ) {
    const existing = await this.findOneEntry(id, institutionId);

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };

    if (dto.designationSnapshot !== undefined) push('designation_snapshot = ?', dto.designationSnapshot);
    if (dto.bankAccountNo !== undefined) push('bank_account_no = ?', dto.bankAccountNo);
    if (dto.scaleOfPay !== undefined) push('scale_of_pay = ?', dto.scaleOfPay);
    if (dto.basicPay !== undefined) push('basic_pay = ?', dto.basicPay);
    if (dto.da !== undefined) push('da = ?', dto.da);
    if (dto.hra !== undefined) push('hra = ?', dto.hra);
    if (dto.ma !== undefined) push('ma = ?', dto.ma);
    if (dto.totalSalary !== undefined) push('total_salary = ?', dto.totalSalary);
    if (dto.pf !== undefined) push('pf = ?', dto.pf);
    if (dto.otherDeduction !== undefined) push('other_deduction = ?', dto.otherDeduction);
    if (dto.pTax !== undefined) push('p_tax = ?', dto.pTax);
    if (dto.specialPay !== undefined) push('special_pay = ?', dto.specialPay);
    if (dto.netSalary !== undefined) push('net_salary = ?', dto.netSalary);
    if (dto.status !== undefined) push('status = ?', dto.status);
    if (dto.approvedAt !== undefined) push('approved_at = ?', dto.approvedAt ? new Date(dto.approvedAt) : null);
    if (dto.approvedBy !== undefined) push('approved_by = ?', dto.approvedBy);

    if (fields.length === 0) throw new BadRequestException('No fields to update');

    const result = await this.db.one<{
      id: string;
      institution_id: string;
      cycle_id?: string | null;
      account_id?: string | null;
      designation_snapshot?: string | null;
      bank_account_no?: string | null;
      scale_of_pay?: number | null;
      basic_pay?: number | null;
      da?: number | null;
      hra?: number | null;
      ma?: number | null;
      total_salary?: number | null;
      pf?: number | null;
      other_deduction?: number | null;
      p_tax?: number | null;
      special_pay?: number | null;
      net_salary?: number | null;
      status?: string | null;
      approved_at?: string | null;
      approved_by?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      UPDATE ops.salary_entries SET ${fields.join(', ')}
        WHERE id = $${values.length + 1} AND institution_id = $${values.length + 2}
        RETURNING *
    `, [...values, id, institutionId]);

    return result;
  }

  async removeEntry(id: string, institutionId: string) {
    await this.findOneEntry(id, institutionId);
    await this.db.query(
      `DELETE FROM ops.salary_entries WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [id, institutionId],
    );
    return { message: 'Salary entry deleted' };
  }

  // ─── Bulk / publish / import (ported from SMCE SalaryService) ────────────

  async publishEntries(
    cycleId: string,
    entryUserIds: string[],
    user: AuthUser,
  ) {
    if (!this.canIssueSheets(user)) {
      throw new ForbiddenException(
        'Only Accounts or the Principal can publish salary slips',
      );
    }
    const cycle = await this.findOneCycle(cycleId, user.institutionId!);
    if (cycle.status === 'LOCKED') {
      throw new ForbiddenException('Locked cycles cannot be published');
    }
    const rawIds = [
      ...new Set(
        (entryUserIds || []).map((u) => String(u).trim()).filter(Boolean),
      ),
    ];
    if (rawIds.length === 0) {
      throw new BadRequestException('Pick at least one staff slip to publish');
    }
    if (rawIds.length > 500) {
      throw new BadRequestException('Publish limited to 500 slips at once');
    }
    const ids: string[] = [];
    for (const raw of rawIds) {
      const resolved = await this.resolveAccountId(raw, user.institutionId!);
      if (resolved) ids.push(resolved);
    }
    const found = await this.db.query<any>(
      `SELECT account_id FROM ops.salary_entries
        WHERE cycle_id = $1::uuid AND account_id = ANY($2::uuid[])`,
      [cycleId, ids],
    );
    const foundIds = new Set(found.rows.map((r: any) => r.account_id));
    const missing = ids.filter((u) => !foundIds.has(u));
    if (missing.length > 0 || ids.length !== rawIds.length) {
      throw new BadRequestException(
        `${Math.max(missing.length, rawIds.length - foundIds.size)} selected staff have no salary row in this sheet yet`,
      );
    }
    await this.db.query(
      `UPDATE ops.salary_entries
        SET is_published = true, published_at = NOW(), updated_at = NOW()
        WHERE cycle_id = $1::uuid AND account_id = ANY($2::uuid[])`,
      [cycleId, ids],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.id,
      action: 'SALARY_CYCLE_PUBLISHED',
      entityType: 'salary_cycle',
      entityId: cycleId,
      metadata: { scope: 'individual', userIds: ids },
    });
    return { published: ids.length, cycleId };
  }

  async importEntries(
    cycleId: string,
    entries: SalaryEntryInput[],
    user: AuthUser,
  ) {
    if (!entries?.length) {
      throw new BadRequestException('No entries to import');
    }
    if (entries.length > 500) {
      throw new BadRequestException('Import limited to 500 rows at once');
    }
    const results: any[] = [];
    for (const e of entries) {
      results.push(await this.upsertEntry(cycleId, e, user));
    }
    return { imported: results.length, entries: results };
  }

  async removeEntryByUser(cycleId: string, userId: string, user: AuthUser) {
    if (!this.canIssueSheets(user)) {
      throw new ForbiddenException('No permission to modify salary entries');
    }
    const cycle = await this.findOneCycle(cycleId, user.institutionId!);
    if (cycle.status !== 'DRAFT') {
      throw new BadRequestException('Only draft sheet entries can be removed');
    }
    const accountId =
      (await this.resolveAccountId(userId, user.institutionId!)) || userId;
    const res = await this.db.query<any>(
      `DELETE FROM ops.salary_entries
        WHERE cycle_id = $1::uuid AND account_id = $2::uuid AND institution_id = $3::uuid
        RETURNING id`,
      [cycleId, accountId, user.institutionId],
    );
    if (res.rows.length === 0) {
      throw new NotFoundException('Salary entry not found');
    }
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.id,
      action: 'SALARY_ENTRY_REMOVED',
      entityType: 'salary_entry',
      entityId: res.rows[0].id,
      metadata: { cycleId, userId: accountId },
    });
    return { removed: true };
  }

  /** Latest salary row of one employee across all months (auto-fill source). */
  async getLastEntry(userId: string, institutionId: string) {
    const accountId =
      (await this.resolveAccountId(userId, institutionId)) || userId;
    const row = await this.db.maybeOne<any>(
      `SELECT se.* FROM ops.salary_entries se
       JOIN ops.salary_cycles sc ON sc.id = se.cycle_id
       WHERE se.account_id = $1::uuid AND se.institution_id = $2::uuid
       ORDER BY sc.month DESC, se.updated_at DESC
       LIMIT 1`,
      [accountId, institutionId],
    );
    if (!row) {
      throw new NotFoundException('No previous salary entry for this staff');
    }
    return row;
  }

  /** Minimal staff list of one department for adding rows to a sheet. */
  async departmentRoster(departmentId: string, user: AuthUser) {
    const dept = await this.db.maybeOne<any>(
      `SELECT id, name FROM core.departments
        WHERE id = $1::uuid AND institution_id = $2::uuid AND is_active = true LIMIT 1`,
      [departmentId, user.institutionId],
    );
    if (!dept) {
      throw new BadRequestException('Department not in this organisation');
    }
    const res = await this.db.query<any>(
      `SELECT a.id, a.full_name AS name, a.full_name, a.email, m.barcode_value,
              des.name AS designation
       FROM core.institution_memberships m
       JOIN core.accounts a ON a.id = m.account_id
       LEFT JOIN core.designations des ON des.id = m.designation_id
       WHERE m.department_id = $1::uuid AND m.institution_id = $2::uuid
         AND m.status = 'active' AND a.status = 'active'
       ORDER BY a.full_name`,
      [departmentId, user.institutionId],
    );
    return { department: dept, members: res.rows };
  }

  /**
   * Entries of one cycle. Managers see all; employees only their own slip,
   * and only once published (individually or via a published/locked cycle).
   */
  async listEntriesForCycle(cycleId: string, user: AuthUser) {
    await this.findOneCycle(cycleId, user.institutionId!);
    const isManager = this.canIssueSheets(user);
    const params: unknown[] = [cycleId, user.institutionId];
    let where = `se.cycle_id = $1::uuid AND se.institution_id = $2::uuid`;
    if (!isManager) {
      where += ` AND se.account_id = $3::uuid AND (se.is_published = true OR EXISTS (
        SELECT 1 FROM ops.salary_cycles sc
        WHERE sc.id = se.cycle_id AND sc.status IN ('PUBLISHED','LOCKED')))`;
      params.push(user.id);
    }
    const res = await this.db.query<any>(
      `SELECT se.*, a.full_name AS name, a.full_name, a.email, m.barcode_value,
              hr.signature_s3_key, hr.bank_account_no AS profile_bank_account_no,
              hr.pan_number, hr.aadhaar_number, hr.address,
              d.name AS department_name, des.name AS designation
       FROM ops.salary_entries se
       JOIN core.accounts a ON a.id = se.account_id
       LEFT JOIN core.institution_memberships m
              ON m.account_id = se.account_id AND m.institution_id = se.institution_id
       LEFT JOIN core.designations des ON des.id = m.designation_id
       LEFT JOIN core.staff_hr_profiles hr
              ON hr.account_id = se.account_id AND hr.institution_id = se.institution_id
       LEFT JOIN core.departments d ON d.id = m.department_id
       WHERE ${where}
       ORDER BY a.full_name`,
      params,
    );
    return res.rows;
  }

  // ─── Employee self-service ───────────────────────────────────────────────

  async mySlip(cycleId: string, user: AuthUser) {
    const row = await this.db.maybeOne<any>(
      `SELECT se.*, sc.month, sc.title, sc.status AS cycle_status, sc.department_id,
              d.name AS department_name, hr.signature_s3_key,
              hr.bank_account_no AS profile_bank_account_no, hr.pan_number, hr.aadhaar_number, hr.address,
              i.name AS institution_name
       FROM ops.salary_entries se
       JOIN ops.salary_cycles sc ON sc.id = se.cycle_id
       LEFT JOIN core.institution_memberships m
              ON m.account_id = se.account_id AND m.institution_id = se.institution_id
       LEFT JOIN core.staff_hr_profiles hr
              ON hr.account_id = se.account_id AND hr.institution_id = se.institution_id
       LEFT JOIN core.departments d ON d.id = sc.department_id
       JOIN core.institutions i ON i.id = sc.institution_id
       WHERE se.cycle_id = $1::uuid AND se.account_id = $2::uuid AND se.institution_id = $3::uuid LIMIT 1`,
      [cycleId, user.id, user.institutionId],
    );
    if (!row) {
      throw new NotFoundException('No salary slip for you in this cycle');
    }
    if (row.cycle_status === 'DRAFT' && !row.is_published) {
      throw new ForbiddenException('Your salary slip is not published yet');
    }
    const signatureUrl = await this.signatureUrlFor(row.signature_s3_key);
    return {
      ...row,
      signatureUrl,
      hasSignature: !!row.signature_s3_key,
    };
  }

  async myHistory(user: AuthUser) {
    const res = await this.db.query<any>(
      `SELECT se.id, se.status, se.net_salary, se.total_salary, se.approved_at,
              se.is_published, se.published_at,
              sc.id AS cycle_id, sc.month, sc.title, sc.status AS cycle_status
       FROM ops.salary_entries se
       JOIN ops.salary_cycles sc ON sc.id = se.cycle_id
       WHERE se.account_id = $1::uuid AND se.institution_id = $2::uuid
         AND (se.is_published = true OR sc.status IN ('PUBLISHED','LOCKED'))
       ORDER BY sc.month DESC`,
      [user.id, user.institutionId],
    );
    return res.rows;
  }

  async approveMine(cycleId: string, user: AuthUser) {
    const slip: any = await this.mySlip(cycleId, user);
    if (slip.status === 'APPROVED') return slip;
    if (!slip.signature_s3_key) {
      throw new BadRequestException(
        'Upload your signature first — approval requires it',
      );
    }
    const row = await this.db.one<any>(
      `UPDATE ops.salary_entries
        SET status = 'APPROVED', approved_at = NOW(),
            signature_s3_key_snapshot = $1, updated_at = NOW()
        WHERE cycle_id = $2::uuid AND account_id = $3::uuid AND institution_id = $4::uuid
        RETURNING *`,
      [slip.signature_s3_key, cycleId, user.id, user.institutionId],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.id,
      action: 'SALARY_APPROVED',
      entityType: 'salary_entry',
      entityId: row.id,
      metadata: { cycleId },
    });
    return row;
  }

  // ─── Principal print ─────────────────────────────────────────────────────

  async printData(cycleId: string, user: AuthUser) {
    const cycle = await this.findOneCycle(cycleId, user.institutionId!);
    const res = await this.db.query<any>(
      `SELECT se.*, a.full_name AS name, a.full_name, m.barcode_value,
              hr.signature_s3_key, hr.bank_account_no AS profile_bank_account_no,
              hr.pan_number, hr.aadhaar_number, hr.address,
              d.name AS department_name, i.name AS institution_name
       FROM ops.salary_entries se
       JOIN core.accounts a ON a.id = se.account_id
       LEFT JOIN core.institution_memberships m
              ON m.account_id = se.account_id AND m.institution_id = se.institution_id
       LEFT JOIN core.staff_hr_profiles hr
              ON hr.account_id = se.account_id AND hr.institution_id = se.institution_id
       LEFT JOIN core.departments d ON d.id = m.department_id
       JOIN core.institutions i ON i.id = se.institution_id
       WHERE se.cycle_id = $1::uuid AND se.institution_id = $2::uuid
       ORDER BY a.full_name`,
      [cycleId, user.institutionId],
    );
    const rows: any[] = [];
    for (const r of res.rows) {
      const key = r.signature_s3_key_snapshot || r.signature_s3_key;
      const signatureUrl =
        key && r.status === 'APPROVED'
          ? await this.signatureUrlFor(key)
          : null;
      rows.push({ ...r, signatureUrl });
    }
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.id,
      action: 'SALARY_EXPORTED',
      entityType: 'salary_cycle',
      entityId: cycleId,
      metadata: { rows: rows.length },
    });
    return {
      cycle,
      institutionName: rows[0]?.institution_name || cycle.institution_id,
      departmentName:
        (cycle as any).department_name || rows[0]?.department_name || '',
      rows,
      approvedCount: rows.filter((r) => r.status === 'APPROVED').length,
      totalCount: rows.length,
    };
  }
}
