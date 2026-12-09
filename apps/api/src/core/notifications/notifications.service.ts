import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { normalizePage, pageMeta } from '../../common/utils/pagination';
import { NotificationsGateway } from './notifications.gateway';
import {
  RegisterPushTokenDto,
  SendNotificationDto,
} from './dto/notifications.dto';

export interface CreateNotificationInput {
  institutionId?: string | null;
  accountId: string;
  type: string;
  title: string;
  body?: string | null;
  data?: Record<string, any>;
  referenceType?: string | null;
  referenceId?: string | null;
}

interface NotificationRow {
  id: string;
  institution_id: string | null;
  account_id: string;
  type: string;
  title: string;
  body: string | null;
  data: Record<string, any>;
  reference_type: string | null;
  reference_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string | Date;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async list(user: AuthUser, query: Record<string, any>) {
    const { page, limit, offset } = normalizePage(query);
    const where: string[] = [
      'account_id = $1',
      '(($2::uuid is null and institution_id is null) or institution_id = $2)',
    ];
    const values: unknown[] = [user.accountId, user.institutionId ?? null];
    if (query.unreadOnly === 'true' || query.unreadOnly === true) {
      where.push('is_read = false');
    }
    if (query.type) {
      values.push(query.type);
      where.push(`type = $${values.length}`);
    }

    const [rows, total, unread] = await Promise.all([
      this.db
        .query(
          `select id, institution_id, account_id, type, title, body, data,
                  reference_type, reference_id, is_read, read_at, created_at
             from core.notifications
            where ${where.join(' and ')}
            order by created_at desc
            limit $${values.length + 1} offset $${values.length + 2}`,
          [...values, limit, offset],
        )
        .then((result) => result.rows),
      this.db
        .one<{ count: string }>(
          `select count(*)::text as count from core.notifications
            where ${where.join(' and ')}`,
          values,
        )
        .then((result) => Number(result.count)),
      this.unreadCount(user),
    ]);

    return {
      data: rows,
      meta: pageMeta(total, page, limit),
      unreadCount: unread.unreadCount,
    };
  }

  async unreadCount(user: AuthUser) {
    const row = await this.db.one<{ count: string }>(
      `select count(*)::text as count from core.notifications
        where account_id = $1
          and is_read = false
          and (($2::uuid is null and institution_id is null) or institution_id = $2)`,
      [user.accountId, user.institutionId ?? null],
    );
    return { unreadCount: Number(row.count) };
  }

  async markRead(user: AuthUser, id: string) {
    const row = await this.db.maybeOne(
      `update core.notifications
          set is_read = true, read_at = coalesce(read_at, now())
        where id = $1 and account_id = $2
        returning *`,
      [id, user.accountId],
    );
    if (!row) throw new NotFoundException('Notification not found');
    return row;
  }

  async markAllRead(user: AuthUser) {
    const result = await this.db.query(
      `update core.notifications
          set is_read = true, read_at = coalesce(read_at, now())
        where account_id = $1 and is_read = false`,
      [user.accountId],
    );
    return { updated: result.rowCount ?? 0 };
  }

  async remove(user: AuthUser, id: string) {
    const result = await this.db.query(
      'delete from core.notifications where id = $1 and account_id = $2',
      [id, user.accountId],
    );
    if ((result.rowCount ?? 0) === 0) {
      throw new NotFoundException('Notification not found');
    }
    return { message: 'Notification deleted' };
  }

  // ─── Push tokens ─────────────────────────────────────────────────────────

  async listPushTokens(user: AuthUser) {
    return this.db
      .query(
        `select id, platform, device_id, is_active, last_seen_at, created_at
           from core.push_tokens
          where account_id = $1
          order by last_seen_at desc`,
        [user.accountId],
      )
      .then((result) => ({ data: result.rows }));
  }

  async registerPushToken(user: AuthUser, dto: RegisterPushTokenDto) {
    const row = await this.db.one(
      `insert into core.push_tokens
         (account_id, token, platform, device_id, is_active, last_seen_at)
       values ($1, $2, $3, $4, true, now())
       on conflict (token) do update
         set account_id = excluded.account_id,
             platform = excluded.platform,
             device_id = excluded.device_id,
             is_active = true,
             last_seen_at = now()
       returning id, platform, device_id, is_active, last_seen_at`,
      [
        user.accountId,
        dto.token.trim(),
        dto.platform,
        dto.deviceId?.trim() || null,
      ],
    );
    return row;
  }

  async unregisterPushToken(user: AuthUser, token: string) {
    await this.db.query(
      `update core.push_tokens
          set is_active = false
        where account_id = $1 and token = $2`,
      [user.accountId, token.trim()],
    );
    return { message: 'Push token unregistered' };
  }

  // ─── Creation / fan-out ──────────────────────────────────────────────────

  async create(input: CreateNotificationInput) {
    const row = await this.db.one<NotificationRow>(
      `insert into core.notifications
         (institution_id, account_id, type, title, body, data,
          reference_type, reference_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       returning *`,
      [
        input.institutionId ?? null,
        input.accountId,
        input.type,
        input.title,
        input.body ?? null,
        input.data ?? {},
        input.referenceType ?? null,
        input.referenceId ?? null,
      ],
    );
    this.emit(row);
    return row;
  }

  async send(user: AuthUser, dto: SendNotificationDto) {
    if (!user.institutionId) {
      throw new BadRequestException('An active institution is required');
    }
    if (
      (!dto.accountIds || dto.accountIds.length === 0) &&
      !dto.persona &&
      !dto.designationId
    ) {
      throw new BadRequestException(
        'Supply at least one target: accountIds, persona or designationId',
      );
    }

    const recipients = await this.db
      .query<{ account_id: string }>(
        `select distinct m.account_id
           from core.institution_memberships m
          where m.institution_id = $1
            and m.status = 'active'
            and ($2::text is null or m.persona = $2)
            and ($3::uuid is null or m.designation_id = $3)
            and ($4::uuid[] is null or m.account_id = any($4::uuid[]))
          limit 2000`,
        [
          user.institutionId,
          dto.persona ?? null,
          dto.designationId ?? null,
          dto.accountIds && dto.accountIds.length > 0 ? dto.accountIds : null,
        ],
      )
      .then((result) => result.rows.map((row) => row.account_id));

    if (recipients.length === 0) return { sent: 0 };

    const rows = await this.db
      .query<NotificationRow>(
        `insert into core.notifications
           (institution_id, account_id, type, title, body, data,
            reference_type, reference_id)
         select $1, unnest($2::uuid[]), $3, $4, $5, $6, $7, $8
         returning *`,
        [
          user.institutionId,
          recipients,
          dto.type,
          dto.title,
          dto.body ?? null,
          dto.data ?? {},
          dto.referenceType ?? null,
          dto.referenceId ?? null,
        ],
      )
      .then((result) => result.rows);

    for (const row of rows) this.emit(row);
    this.logger.log(
      `Sent notification "${dto.title}" to ${rows.length} members of ${user.institutionId}`,
    );
    return { sent: rows.length };
  }

  private emit(row: NotificationRow) {
    this.gateway.notifyAccount(row.account_id, {
      id: row.id,
      institutionId: row.institution_id,
      accountId: row.account_id,
      type: row.type,
      title: row.title,
      body: row.body,
      data: row.data,
      referenceType: row.reference_type,
      referenceId: row.reference_id,
      isRead: row.is_read,
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : `${row.created_at}`,
    });
  }
}
