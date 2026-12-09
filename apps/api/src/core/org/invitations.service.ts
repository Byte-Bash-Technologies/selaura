import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  CreateInvitationDto,
  UpdateInvitationDto,
} from './dto/org.dto';

@Injectable()
export class InvitationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async list(user: AuthUser) {
    return this.db
      .query(
        `select i.id, i.code, i.email, i.max_uses, i.used_count,
                i.expires_at, i.is_active, i.created_at,
                i.designation_id, d.code as designation_code,
                d.name as designation_name,
                i.department_id, dep.name as department_name,
                creator.full_name as created_by_name,
                case
                  when not i.is_active then 'REVOKED'
                  when i.expires_at is not null and i.expires_at <= now() then 'EXPIRED'
                  when i.max_uses > 0 and i.used_count >= i.max_uses then 'EXHAUSTED'
                  else 'ACTIVE'
                end as status
           from core.invitations i
           join core.designations d on d.id = i.designation_id
           left join core.departments dep on dep.id = i.department_id
           left join core.accounts creator on creator.id = i.created_by
          where i.institution_id = $1
          order by i.created_at desc`,
        [user.institutionId],
      )
      .then((result) => ({ data: result.rows }));
  }

  async create(user: AuthUser, dto: CreateInvitationDto) {
    await this.assertDesignation(user.institutionId!, dto.designationId);
    if (dto.departmentId) {
      await this.assertDepartment(user.institutionId!, dto.departmentId);
    }
    if (dto.expiresAt && Number.isNaN(new Date(dto.expiresAt).getTime())) {
      throw new BadRequestException('Invalid expiresAt');
    }

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const code = this.generateCode(8);
      const collision = await this.db.maybeOne(
        `select 1 from core.institutions where invite_code = $1
         union all
         select 1 from core.invitations where code = $1
         limit 1`,
        [code],
      );
      if (collision) continue;

      const row = await this.db.one(
        `insert into core.invitations
           (institution_id, department_id, designation_id, code, email,
            max_uses, expires_at, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         returning *`,
        [
          user.institutionId,
          dto.departmentId ?? null,
          dto.designationId,
          code,
          dto.email?.trim().toLowerCase() || null,
          dto.maxUses ?? 0,
          dto.expiresAt ? new Date(dto.expiresAt) : null,
          user.accountId,
        ],
      );
      await this.audit.record({
        institutionId: user.institutionId,
        actorAccountId: user.accountId,
        action: 'INVITATION_CREATED',
        entityType: 'invitation',
        entityId: row.id,
        metadata: {
          designationId: dto.designationId,
          departmentId: dto.departmentId ?? null,
          maxUses: dto.maxUses ?? 0,
          email: dto.email ?? null,
        },
      });
      return row;
    }
    throw new ConflictException('Could not allocate a unique invite code');
  }

  async update(user: AuthUser, invitationId: string, dto: UpdateInvitationDto) {
    await this.getInvitation(user.institutionId!, invitationId);
    if (dto.designationId) {
      await this.assertDesignation(user.institutionId!, dto.designationId);
    }
    if (dto.departmentId) {
      await this.assertDepartment(user.institutionId!, dto.departmentId);
    }
    if (dto.expiresAt && Number.isNaN(new Date(dto.expiresAt).getTime())) {
      throw new BadRequestException('Invalid expiresAt');
    }
    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };
    if (dto.designationId !== undefined) push('designation_id = ?', dto.designationId);
    if (dto.departmentId !== undefined) push('department_id = ?', dto.departmentId);
    if (dto.email !== undefined) {
      push('email = ?', dto.email?.trim().toLowerCase() || null);
    }
    if (dto.maxUses !== undefined) push('max_uses = ?', dto.maxUses);
    if (dto.expiresAt !== undefined) {
      push('expires_at = ?', dto.expiresAt ? new Date(dto.expiresAt) : null);
    }
    if (dto.isActive !== undefined) push('is_active = ?', dto.isActive);
    if (fields.length === 0) {
      return this.getInvitation(user.institutionId!, invitationId);
    }
    values.push(invitationId, user.institutionId);
    const row = await this.db.one(
      `update core.invitations set ${fields.join(', ')}
        where id = $${values.length - 1} and institution_id = $${values.length}
        returning *`,
      values,
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'INVITATION_UPDATED',
      entityType: 'invitation',
      entityId: invitationId,
      metadata: dto,
    });
    return row;
  }

  async revoke(user: AuthUser, invitationId: string) {
    await this.getInvitation(user.institutionId!, invitationId);
    await this.db.query(
      `update core.invitations set is_active = false
        where id = $1 and institution_id = $2`,
      [invitationId, user.institutionId],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'INVITATION_REVOKED',
      entityType: 'invitation',
      entityId: invitationId,
    });
    return { message: 'Invitation revoked' };
  }

  private async getInvitation(institutionId: string, invitationId: string) {
    const row = await this.db.maybeOne(
      'select * from core.invitations where id = $1 and institution_id = $2',
      [invitationId, institutionId],
    );
    if (!row) throw new NotFoundException('Invitation not found');
    return row;
  }

  private async assertDesignation(institutionId: string, designationId: string) {
    const row = await this.db.maybeOne(
      'select 1 from core.designations where id = $1 and institution_id = $2',
      [designationId, institutionId],
    );
    if (!row) throw new BadRequestException('Designation not found');
  }

  private async assertDepartment(institutionId: string, departmentId: string) {
    const row = await this.db.maybeOne(
      'select 1 from core.departments where id = $1 and institution_id = $2',
      [departmentId, institutionId],
    );
    if (!row) throw new BadRequestException('Department not found');
  }

  private generateCode(length: number): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }
}
