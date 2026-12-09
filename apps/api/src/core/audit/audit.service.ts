import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { normalizePage, pageMeta } from '../../common/utils/pagination';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

export interface AuditEntry {
  institutionId?: string | null;
  actorAccountId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, any>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly db: DatabaseService) {}

  /** Audit writes must never break the business operation they describe. */
  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.db.query(
        `insert into core.audit_logs
           (institution_id, actor_account_id, action, entity_type, entity_id,
            metadata, ip_address, user_agent)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          entry.institutionId ?? null,
          entry.actorAccountId ?? null,
          entry.action,
          entry.entityType,
          entry.entityId ?? null,
          entry.metadata ?? {},
          entry.ipAddress ?? null,
          entry.userAgent ?? null,
        ],
      );
    } catch (error) {
      this.logger.warn(`Audit write failed: ${(error as Error).message}`);
    }
  }

  async list(
    user: AuthUser,
    query: {
      entityType?: string;
      entityId?: string;
      action?: string;
      actorAccountId?: string;
      from?: string;
      to?: string;
      page?: string | number;
      limit?: string | number;
    },
  ) {
    const { page, limit, offset } = normalizePage(query);
    const where: string[] = ['institution_id = $1'];
    const values: unknown[] = [user.institutionId];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      where.push(sql.replace('?', `$${values.length}`));
    };
    if (query.entityType) push('entity_type = ?', query.entityType);
    if (query.entityId) push('entity_id = ?', query.entityId);
    if (query.action) push('action = ?', query.action);
    if (query.actorAccountId) push('actor_account_id = ?', query.actorAccountId);
    if (query.from) push('created_at >= ?', query.from);
    if (query.to) push('created_at <= ?', query.to);

    const [rows, total] = await Promise.all([
      this.db
        .query(
          `select a.id, a.institution_id, a.actor_account_id,
                  acc.full_name as actor_name, acc.email as actor_email,
                  a.action, a.entity_type, a.entity_id, a.metadata,
                  host(a.ip_address) as ip_address, a.user_agent, a.created_at
             from core.audit_logs a
             left join core.accounts acc on acc.id = a.actor_account_id
            where ${where.join(' and ')}
            order by a.created_at desc
            limit $${values.length + 1} offset $${values.length + 2}`,
          [...values, limit, offset],
        )
        .then((result) => result.rows),
      this.db
        .query<{ count: string }>(
          `select count(*)::text as count from core.audit_logs
            where ${where.join(' and ')}`,
          values,
        )
        .then((result) => Number(result.rows[0]?.count ?? 0)),
    ]);

    return { data: rows, meta: pageMeta(total, page, limit) };
  }
}
