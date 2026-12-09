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
export class OpsSalaryService {
  private readonly logger = new Logger(OpsSalaryService.name);

  constructor(private readonly db: DatabaseService) {}

  async createCycle(dto: {
    institutionId: string;
    departmentId?: string | null;
    month: string; // YYYY-MM-01
    title: string;
    status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
    createdBy?: string | null;
  }) {
    // validate month format YYYY-MM-01
    if (!/^\d{4}-\d{2}-01$/.test(dto.month)) {
      throw new BadRequestException('month must be YYYY-MM-01 format');
    }

    // validate department if provided
    if (dto.departmentId) {
      const dept = await this.db.maybeOne(
        `SELECT id FROM core.departments WHERE id = $1::uuid AND institution_id = $2::uuid`,
        [dto.departmentId, dto.institutionId],
      );
      if (!dept) throw new BadRequestException('Department not found in this institution');
    }

    const result = await this.db.one(
      `INSERT INTO ops.salary_cycles
         (id, institution_id, department_id, month, title, status, created_by)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, $5::text, $6::text, $7::uuid)
       RETURNING id`,
      [
        uuidv4(),
        dto.institutionId,
        dto.departmentId || null,
        new Date(dto.month),
        dto.title,
        dto.status ?? 'DRAFT',
        dto.createdBy || null,
      ],
    );
    return { id: result.id };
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
    },
    institutionId: string,
  ) {
    const existing = await this.findOneCycle(id, institutionId);

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };

    if (dto.title !== undefined) push('title = ?', dto.title);
    if (dto.departmentId !== undefined) push('department_id = ?', dto.departmentId);
    if (dto.status !== undefined) push('status = ?', dto.status);

    if (fields.length === 0) throw new BadRequestException('No fields to update');

    const result = await this.db.one<{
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
      UPDATE ops.salary_cycles SET ${fields.join(', ')}
        WHERE id = $${values.length + 1} AND institution_id = $${values.length + 2}
        RETURNING *
    `, [...values, id, institutionId]);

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

  async createEntry(dto: {
    cycleId: string;
    institutionId: string;
    accountId: string;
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
  }) {
    // validate cycle exists and belongs to institution
    const cycle = await this.db.maybeOne(
      `SELECT id FROM ops.salary_cycles WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [dto.cycleId, dto.institutionId],
    );
    if (!cycle) throw new NotFoundException('Salary cycle not found');

    // validate account exists and belongs to institution
    const account = await this.db.maybeOne(
      `SELECT id FROM core.accounts WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [dto.accountId, dto.institutionId],
    );
    if (!account) throw new NotFoundException('Account not found');

    const result = await this.db.one(
      `INSERT INTO ops.salary_entries
         (id, cycle_id, institution_id, account_id, designation_snapshot,
          bank_account_no, scale_of_pay, basic_pay, da, hra, ma,
          total_salary, pf, other_deduction, p_tax, special_pay, net_salary,
          status, approved_at, approved_by)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::text,
          $6::text, $7::text, $8::numeric, $9::numeric, $10::numeric,
          $11::numeric, $12::numeric, $13::numeric, $14::numeric,
          $15::numeric, $16::numeric, $17::text, $18::timestamp with time zone,
          $19::uuid)
       RETURNING id`,
      [
        uuidv4(),
        dto.cycleId,
        dto.institutionId,
        dto.accountId,
        dto.designationSnapshot || null,
        dto.bankAccountNo || null,
        dto.scaleOfPay || null,
        dto.basicPay ?? 0,
        dto.da ?? 0,
        dto.hra ?? 0,
        dto.ma ?? 0,
        dto.totalSalary ?? 0,
        dto.pf ?? 0,
        dto.otherDeduction ?? 0,
        dto.pTax ?? 0,
        dto.specialPay ?? 0,
        dto.netSalary ?? 0,
        dto.status ?? 'PENDING',
        dto.approvedAt ? new Date(dto.approvedAt) : null,
        dto.approvedBy || null,
      ],
    );
    return { id: result.id };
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
      SELECT e.*, d.name as department_name, ac.display_name as account_name
      FROM ops.salary_entries e
      LEFT JOIN core.departments d ON d.id = (SELECT department_id FROM core.accounts WHERE id = e.account_id)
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
      SELECT e.*, d.name as department_name, ac.display_name as account_name
      FROM ops.salary_entries e
      LEFT JOIN core.departments d ON d.id = (SELECT department_id FROM core.accounts WHERE id = e.account_id)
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
}
