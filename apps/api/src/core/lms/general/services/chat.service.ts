import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { SupabaseService } from '../../../../supabase/supabase.service';
import { ClassBridgeService } from './class-bridge.service';
import { NotificationsService } from '../../../notifications/notifications.service';
import type { SyllabusUploadFile } from '../../teacher/utils/syllabus-file.util';
import { SendMessageDto, ReactToMessageDto, CreateChatPollDto, EditMessageDto, SearchMessagesDto } from '../dto/chat.dto';

const PRESENCE_TTL_MS = 45_000;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  constructor(
    private readonly db: DatabaseService,
    private readonly supabase: SupabaseService,
    private readonly classBridge: ClassBridgeService,
    private readonly notifications: NotificationsService,
  ) {}

  private async senderOf(accountId: string | null, classId?: string) {
    if (!accountId) return null;
    const row = await this.db.maybeOne<any>(
      `select a.id, a.full_name, a.avatar_no,
              coalesce(m.legacy_role, case m.persona when 'teaching_staff' then 'teacher' when 'student' then 'student' else m.persona end) as role
         from core.accounts a
         left join core.institution_memberships m
           on m.account_id = a.id and m.status = 'active'
          and m.institution_id = (select institution_id from lms.subjects where id = $2)
        where a.id = $1
        order by (m.id is not null) desc limit 1`, [accountId, classId ?? null]).catch(()=>null);
    if (!row) {
      // Fallback without institution scoping
      return this.db.maybeOne(`select id, full_name, avatar_no, null as role from core.accounts where id = $1`, [accountId]).catch(()=>null);
    }
    return row;
  }

  private async assemble(msg: any) {
    const classId = msg.class_id;
    const sender = await this.senderOf(msg.sender_id, classId);
    const reactionsRaw = (await this.db.query(
      `select r.emoji, r.user_id, a.full_name from lms.chat_message_reactions r
         left join core.accounts a on a.id = r.user_id where r.message_id = $1`, [msg.id])).rows;
    const reactions = reactionsRaw.map((r:any)=>({ emoji: r.emoji, user_id: r.user_id, users: { full_name: r.full_name } }));

    const pollsRaw = (await this.db.query(`select * from lms.chat_polls where message_id = $1`, [msg.id])).rows;
    const polls: any[] = [];
    for (const poll of pollsRaw) {
      const opts = (await this.db.query(`select * from lms.chat_poll_options where poll_id = $1 order by created_at asc`, [poll.id])).rows;
      const options: any[] = [];
      for (const o of opts) {
        const votes = (await this.db.query(`select user_id from lms.chat_poll_votes where poll_option_id = $1`, [o.id])).rows;
        options.push({ id: o.id, option_text: o.option_text, chat_poll_votes: votes });
      }
      polls.push({ id: poll.id, question: poll.question, expires_at: poll.expires_at, chat_poll_options: options });
    }

    const attachments = (await this.db.query(`select * from lms.chat_attachments where message_id = $1`, [msg.id])).rows;

    let reply_to: any = null;
    if (msg.reply_to_id) {
      const reply = await this.db.maybeOne<any>(`select * from lms.chat_messages where id = $1`, [msg.reply_to_id]);
      if (reply) {
        reply_to = { id: reply.id, content: reply.content, sender: await this.senderOf(reply.sender_id, reply.class_id) };
      }
    }
    const subject_id = await this.getSubjectIdSafe(classId);
    return {
      ...msg, sender,
      chat_message_reactions: reactions,
      chat_polls: polls,
      chat_attachments: attachments,
      reply_to,
      ...(subject_id ? { subject_id } : {}),
    };
  }

  private async fetchFullMessage(classId: string, messageId: string) {
    const data = await this.db.maybeOne<any>(`select * from lms.chat_messages where id = $1`, [messageId]);
    if (!data) throw new BadRequestException('Message not found');
    return this.assemble(data);
  }

  private async getSubjectIdSafe(classId: string): Promise<string | undefined> {
    try { return await this.classBridge.getSubjectId(classId); } catch { return undefined; }
  }

  private async stampSubjectId(messages: any[]): Promise<any[]> { return messages; } // assemble already stamps

  private async touchMessage(messageId: string) {
    await this.db.query(`update lms.chat_messages set updated_at = now() where id = $1`, [messageId]).catch(()=>undefined);
  }

  private async verifyChatMember(userId: string, classId: string): Promise<void> {
    const subject = await this.db.maybeOne(`select id from lms.subjects where id = $1`, [classId]);
    if (!subject) throw new Error('Class not found');
    const primary = await this.db.maybeOne<any>(`select primary_teacher_account_id from lms.subjects where id = $1`, [classId]);
    if (primary?.primary_teacher_account_id === userId) return;
    const teacher = await this.db.maybeOne(`select id from lms.teacher_subjects where subject_id = $1 and teacher_account_id = $2`, [classId, userId]);
    if (teacher) return;
    const student = await this.db.maybeOne(`select id from lms.student_enrollments where subject_id = $1 and student_account_id = $2`, [classId, userId]);
    if (student) return;
    throw new Error('Not a member of this class');
  }

  private async getActiveUserIds(classId: string): Promise<string[]> {
    const cutoff = new Date(Date.now() - PRESENCE_TTL_MS).toISOString();
    const rows = (await this.db.query(`select user_id from lms.chat_presence where class_id = $1 and updated_at > $2`, [classId, cutoff])).rows;
    return rows.map((r:any)=>r.user_id);
  }

  private pushChatNotification(classId: string, senderId: string, message: any) {
    this.getActiveUserIds(classId)
      .then(async (inChat) => {
        try {
          const subject = await this.db.maybeOne<any>(`select institution_id from lms.subjects where id = $1`, [classId]);
          const members = (await this.db.query(
            `select teacher_account_id as account_id from lms.teacher_subjects where subject_id = $1
             union select primary_teacher_account_id from lms.subjects where id = $1 and primary_teacher_account_id is not null
             union select student_account_id from lms.student_enrollments where subject_id = $1`,
            [classId])).rows;
          const recipientIds = [...new Set(members.map((m:any)=>m.account_id).filter(Boolean))]
            .filter((id:string)=>id !== senderId && !inChat.includes(id)).slice(0,400) as string[];
          const senderName = message?.sender?.full_name || 'Someone';
          const preview = String(message?.content || '📎 Attachment').replace(/\s+/g,' ').trim().slice(0,120);
          for (const accountId of recipientIds) {
            try {
              await this.notifications.create({
                institutionId: subject?.institution_id ?? null,
                accountId, type: 'chat_message', title: senderName, body: preview,
                data: { messageId: message?.id ?? '', classId, subjectId: classId },
                referenceType: 'chat_message', referenceId: message?.id ?? null,
              });
            } catch (e) { this.logger.error(`chat notification failed for ${accountId}`, String(e)); }
          }
        } catch (e) { this.logger.error(`chat push failed for ${classId}`, String(e)); }
      })
      .catch((err:any)=>this.logger.error(`chat push failed for ${classId}`, String(err)));
  }

  async sendMessage(userId: string, subjectId: string, dto: SendMessageDto) {
    let classId: string;
    try { classId = await this.classBridge.getClassId(subjectId); }
    catch (e) { throw new BadRequestException((e as Error).message || 'Class not found'); }
    let message: any;
    try {
      message = await this.db.one<any>(
        `insert into lms.chat_messages (class_id,sender_id,content,message_type,reply_to_id)
         values ($1,$2,$3,$4,$5) returning *`,
        [classId, userId, dto.content, dto.message_type || 'TEXT', dto.reply_to_id ?? null]);
    } catch (e) { throw new BadRequestException((e as Error).message); }
    const payload = await this.assemble(message);
    this.pushChatNotification(classId, userId, payload);
    return payload;
  }

  async getMessages(inputId: string, limit = 50, before?: string) {
    let classId: string;
    try { classId = await this.classBridge.getClassId(inputId); } catch { return []; }
    const lim = Math.min(200, Math.max(1, Number(limit) || 50));
    const rows = before
      ? (await this.db.query(`select * from lms.chat_messages where class_id = $1 and created_at < $2 order by created_at desc limit $3`, [classId, before, lim])).rows
      : (await this.db.query(`select * from lms.chat_messages where class_id = $1 order by created_at desc limit $2`, [classId, lim])).rows;
    const out: any[] = [];
    for (const r of rows) out.push(await this.assemble(r));
    return out;
  }

  async getMessagesSince(inputId: string, since?: string, limit = 100): Promise<{messages:any[]; cursor:string; hasMore:boolean}> {
    let classId: string;
    try { classId = await this.classBridge.getClassId(inputId); }
    catch { return { messages: [], cursor: since || new Date().toISOString(), hasMore: false }; }
    const cursor = new Date().toISOString();
    const lim = Math.min(500, Math.max(1, Number(limit) || 100));
    const rows = since
      ? (await this.db.query(`select * from lms.chat_messages where class_id = $1 and updated_at > $2 order by updated_at asc limit $3`, [classId, since, lim+1])).rows
      : (await this.db.query(`select * from lms.chat_messages where class_id = $1 order by updated_at asc limit $2`, [classId, lim+1])).rows;
    const hasMore = rows.length > lim;
    const page = hasMore ? rows.slice(0, lim) : rows;
    const cursorForPage = hasMore && page.length ? new Date(new Date(page[page.length-1].updated_at).getTime()-1).toISOString() : cursor;
    const messages: any[] = [];
    for (const r of page) messages.push(await this.assemble(r));
    return { messages, cursor: cursorForPage, hasMore };
  }

  async reactToMessage(userId: string, messageId: string, dto: ReactToMessageDto) {
    const msgRef = await this.db.maybeOne(`select class_id from lms.chat_messages where id = $1`, [messageId]);
    if (!msgRef) throw new NotFoundException('Message not found');
    const existing = await this.db.maybeOne<any>(`select id from lms.chat_message_reactions where message_id = $1 and user_id = $2 and emoji = $3`, [messageId, userId, dto.emoji]);
    if (existing) {
      await this.db.query(`delete from lms.chat_message_reactions where id = $1`, [existing.id]);
      await this.touchMessage(messageId);
      return { status: 'removed' };
    }
    await this.db.query(`insert into lms.chat_message_reactions (message_id,user_id,emoji) values ($1,$2,$3)`, [messageId, userId, dto.emoji]);
    await this.touchMessage(messageId);
    return { status: 'added' };
  }

  async createPoll(userId: string, subjectId: string, dto: CreateChatPollDto) {
    const message = await this.sendMessage(userId, subjectId, { content: dto.question, message_type: 'POLL' });
    const poll = await this.db.one<any>(
      `insert into lms.chat_polls (message_id,question,expires_at) values ($1,$2,$3) returning *`,
      [message.id, dto.question, (dto as any).expires_at ?? null]).catch((e)=>{ throw new BadRequestException(e.message); });
    if (dto.options?.length) {
      for (const opt of dto.options) {
        await this.db.query(`insert into lms.chat_poll_options (poll_id,option_text) values ($1,$2)`, [poll.id, opt]);
      }
    }
    return this.fetchFullMessage(message.class_id, message.id);
  }

  async votePoll(userId: string, pollOptionId: string) {
    try {
      // find poll/message to touch
      const opt = await this.db.maybeOne<any>(`select po.poll_id, p.message_id from lms.chat_poll_options po join lms.chat_polls p on p.id = po.poll_id where po.id = $1`, [pollOptionId]);
      await this.db.query(`insert into lms.chat_poll_votes (poll_option_id,user_id) values ($1,$2)`, [pollOptionId, userId]);
      if (opt?.message_id) await this.touchMessage(opt.message_id);
      return { status: 'voted' };
    } catch (e:any) {
      if (e.code === '23505') return { status: 'already_voted' };
      throw new BadRequestException(e.message);
    }
  }

  async deleteMessage(userId: string, messageId: string) {
    const msg = await this.db.maybeOne<any>(`select sender_id, class_id from lms.chat_messages where id = $1`, [messageId]);
    if (!msg) throw new NotFoundException('Message not found');
    if (msg.sender_id !== userId) {
      try { await this.classBridge.verifyTeacherByClassId(userId, msg.class_id); }
      catch { throw new BadRequestException('Not authorized to delete this message'); }
    }
    await this.db.query(`update lms.chat_messages set is_deleted = true, updated_at = now() where id = $1`, [messageId]);
    return { status: 'deleted' };
  }

  async toggleStar(userId: string, classId: string, messageId: string) {
    let resolved: string;
    try { resolved = await this.classBridge.getClassId(classId); } catch { throw new BadRequestException('Class not found'); }
    const existing = await this.db.maybeOne(`select message_id from lms.chat_message_stars where message_id = $1 and user_id = $2`, [messageId, userId]);
    if (existing) {
      await this.db.query(`delete from lms.chat_message_stars where message_id = $1 and user_id = $2`, [messageId, userId]);
      return { status: 'unstarred' };
    }
    try {
      await this.db.query(`insert into lms.chat_message_stars (message_id,user_id,class_id) values ($1,$2,$3)`, [messageId, userId, resolved]);
    } catch (e) { throw new BadRequestException((e as Error).message); }
    return { status: 'starred' };
  }

  async getStarredMessageIds(userId: string, classId: string): Promise<string[]> {
    let resolved: string;
    try { resolved = await this.classBridge.getClassId(classId); } catch { return []; }
    const rows = (await this.db.query(`select message_id from lms.chat_message_stars where user_id = $1 and class_id = $2`, [userId, resolved])).rows;
    return rows.map((r:any)=>r.message_id);
  }

  async pinMessage(userId: string, subjectId: string, messageId: string, isPinned: boolean, pinnedUntil?: string | null) {
    let classId: string;
    try {
      classId = await this.classBridge.getClassId(subjectId);
      await this.verifyChatMember(userId, classId);
    } catch { throw new BadRequestException('Not authorized'); }
    if (isPinned) {
      await this.db.query(`update lms.chat_messages set is_pinned = true, pinned_until = $2, updated_at = now() where id = $1`, [messageId, pinnedUntil ?? null]);
    } else {
      await this.db.query(`update lms.chat_messages set is_pinned = false, updated_at = now() where id = $1`, [messageId]);
    }
    return { status: 'updated' };
  }

  async uploadAttachment(userId: string, subjectId: string, file: SyllabusUploadFile, body?: any) {
    let classId: string;
    try { classId = await this.classBridge.getClassId(subjectId); } catch { throw new BadRequestException('Not authorized'); }
    const bucket = this.supabase.chatBucket();
    const ext = file.originalname.split('.').pop() ?? 'bin';
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    try {
      const { error } = await this.supabase.getAdmin().storage.from(bucket).upload(path, file.buffer, { contentType: file.mimetype, upsert: false });
      if (error) throw error;
    } catch (e) { throw new BadRequestException((e as Error).message); }
    const { data } = this.supabase.getAdmin().storage.from(bucket).getPublicUrl(path);
    const publicUrl = data.publicUrl;
    const isImage = file.mimetype.startsWith('image/');
    const messageType = isImage ? 'IMAGE' : 'FILE';
    const message = await this.sendMessage(userId, subjectId, { content: body?.content || file.originalname, message_type: messageType as any, reply_to_id: body?.reply_to_id });
    await this.db.query(`insert into lms.chat_attachments (message_id,file_url,file_name,file_type,file_size) values ($1,$2,$3,$4,$5)`, [message.id, publicUrl, file.originalname, file.mimetype, file.size])
      .catch((e)=>{ throw new BadRequestException(e.message); });
    return this.fetchFullMessage(classId, message.id);
  }

  async editMessage(userId: string, messageId: string, dto: EditMessageDto) {
    const msg = await this.db.maybeOne<any>(`select sender_id, class_id from lms.chat_messages where id = $1`, [messageId]);
    if (!msg) throw new NotFoundException('Message not found');
    if (msg.sender_id !== userId) throw new BadRequestException('Can only edit your own messages');
    await this.db.query(`update lms.chat_messages set content = $1, updated_at = now() where id = $2`, [dto.content, messageId]);
    return this.fetchFullMessage(msg.class_id, messageId);
  }

  async forwardMessage(userId: string, classId: string, messageId: string) {
    let resolved: string;
    try { resolved = await this.classBridge.getClassId(classId); } catch { throw new BadRequestException('Class not found'); }
    const original = await this.db.maybeOne<any>(`select content, message_type, reply_to_id from lms.chat_messages where id = $1`, [messageId]);
    if (!original) throw new NotFoundException('Message not found');
    const created = await this.db.one<any>(
      `insert into lms.chat_messages (class_id,sender_id,content,message_type,reply_to_id) values ($1,$2,$3,$4,$5) returning id`,
      [resolved, userId, original.content, original.message_type || 'TEXT', original.reply_to_id || null])
      .catch((e)=>{ throw new BadRequestException(e.message); });
    const attachments = (await this.db.query(`select file_url,file_name,file_type,file_size from lms.chat_attachments where message_id = $1`, [messageId])).rows;
    for (const a of attachments) {
      await this.db.query(`insert into lms.chat_attachments (message_id,file_url,file_name,file_type,file_size) values ($1,$2,$3,$4,$5)`, [created.id, a.file_url, a.file_name, a.file_type, a.file_size]);
    }
    const full = await this.fetchFullMessage(resolved, created.id);
    this.pushChatNotification(full.class_id, userId, full);
    return full;
  }

  async searchMessages(classId: string, dto: SearchMessagesDto) {
    let resolved: string;
    try { resolved = await this.classBridge.getClassId(classId); } catch { return { messages: [], total: 0, nextCursor: null }; }
    const limit = Math.min(200, Math.max(1, Number(dto.limit) || 20));
    const q = `%${dto.query.trim()}%`;
    let rows: any[]; let total = 0;
    if (dto.cursor) {
      rows = (await this.db.query(
        `select *, count(*) over()::int as _total from lms.chat_messages where class_id = $1 and is_deleted = false and content ilike $2 and created_at < $3 order by created_at desc limit $4`,
        [resolved, q, dto.cursor, limit])).rows;
    } else {
      rows = (await this.db.query(
        `select *, count(*) over()::int as _total from lms.chat_messages where class_id = $1 and is_deleted = false and content ilike $2 order by created_at desc limit $3`,
        [resolved, q, limit])).rows;
    }
    total = rows[0]?._total ?? 0;
    const messages: any[] = [];
    for (const r of rows) { const { _total, ...rest } = r; messages.push(await this.assemble(rest)); }
    const nextCursor = messages.length >= limit ? messages[messages.length-1].created_at : null;
    return { messages, total, nextCursor };
  }

  async markAsRead(userId: string, classId: string, messageId: string) {
    // Resolve class to canonical where possible (original stored raw param; canonical is safer)
    let resolved = classId;
    try { resolved = await this.classBridge.getClassId(classId); } catch {}
    await this.db.query(
      `insert into lms.chat_read_receipts (user_id,message_id,class_id,read_at) values ($1,$2,$3, now())
       on conflict (user_id,message_id) do update set read_at = now(), class_id = excluded.class_id`,
      [userId, messageId, resolved]).catch(()=>undefined);
    // Also mirror into chat_message_reads if present semantics expected by legacy readers
    await this.db.query(
      `insert into lms.chat_message_reads (message_id,user_id,read_at) values ($1,$2,now())
       on conflict (message_id,user_id) do update set read_at = now()`, [messageId, userId]).catch(()=>undefined);
    return { status: 'read' };
  }

  async getMessageReaders(userId: string, classId: string, messageId: string) {
    let resolved: string;
    try { resolved = await this.classBridge.getClassId(classId); } catch { return { readers: [], total: 0 }; }
    const message = await this.db.maybeOne<any>(`select id, created_at, sender_id from lms.chat_messages where id = $1`, [messageId]);
    if (!message) return { readers: [], total: 0 };
    const receipts = (await this.db.query(
      `select r.user_id, r.message_id, r.read_at, a.full_name,
              coalesce(m.legacy_role, case m.persona when 'teaching_staff' then 'teacher' when 'student' then 'student' else 'student' end) as role
         from lms.chat_read_receipts r
         left join core.accounts a on a.id = r.user_id
         left join core.institution_memberships m on m.account_id = r.user_id and m.status='active'
        where r.class_id = $1 and (r.message_id = $2 or r.read_at >= $3)`,
      [resolved, messageId, message.created_at])).rows;
    const best = new Map<string, any>();
    for (const r of receipts) {
      if (r.user_id === message.sender_id || r.user_id === userId) continue;
      const prev = best.get(r.user_id);
      if (!prev || new Date(r.read_at).getTime() < new Date(prev.read_at).getTime()) best.set(r.user_id, r);
    }
    const readers = Array.from(best.values()).map((r:any)=>({ user_id: r.user_id, full_name: r.full_name || 'Unknown', role: r.role || 'student', read_at: r.read_at }))
      .sort((a,b)=> new Date(a.read_at).getTime()-new Date(b.read_at).getTime());
    return { readers, total: readers.length };
  }

  async markAllRead(userId: string, classId: string) {
    let resolved: string;
    try { resolved = await this.classBridge.getClassId(classId); } catch { return { status: 'read' }; }
    const latest = await this.db.maybeOne<any>(`select id from lms.chat_messages where class_id = $1 and is_deleted = false order by created_at desc limit 1`, [resolved]);
    if (!latest) return { status: 'read' };
    await this.db.query(
      `insert into lms.chat_read_receipts (user_id,message_id,class_id,read_at) values ($1,$2,$3,now())
       on conflict (user_id,message_id) do update set read_at = now()`, [userId, latest.id, resolved]);
    return { status: 'read' };
  }

  async getUnreadCount(userId: string, classId: string) {
    let resolved: string;
    try { resolved = await this.classBridge.getClassId(classId); } catch { return { count: 0 }; }
    const lastRead = await this.db.maybeOne<any>(`select read_at from lms.chat_read_receipts where user_id = $1 and class_id = $2 order by read_at desc limit 1`, [userId, resolved]);
    const since = lastRead?.read_at || new Date(0).toISOString();
    const row = await this.db.one<{count:string}>(`select count(*)::text as count from lms.chat_messages where class_id = $1 and is_deleted = false and sender_id <> $2 and created_at > $3`, [resolved, userId, since]);
    return { count: Number(row.count) };
  }

  async touchPresence(userId: string, inputId: string, userName: string, isTyping: boolean): Promise<{status:string}> {
    let classId: string;
    try { classId = await this.classBridge.getClassId(inputId); } catch { throw new BadRequestException('Class not found'); }
    try {
      await this.db.query(
        `insert into lms.chat_presence (class_id,user_id,user_name,is_typing,updated_at) values ($1,$2,$3,$4,now())
         on conflict (class_id,user_id) do update set user_name = excluded.user_name, is_typing = excluded.is_typing, updated_at = now()`,
        [classId, userId, userName, isTyping]);
    } catch (e) { throw new BadRequestException((e as Error).message); }
    return { status: isTyping ? 'typing' : 'active' };
  }

  async clearPresence(userId: string, inputId: string): Promise<{status:string}> {
    let classId: string;
    try { classId = await this.classBridge.getClassId(inputId); } catch { return { status: 'left' }; }
    await this.db.query(`delete from lms.chat_presence where class_id = $1 and user_id = $2`, [classId, userId]);
    return { status: 'left' };
  }

  async getPresence(userId: string, inputId: string): Promise<{typingUsers:{user_id:string;user_name:string}[]; onlineCount:number; serverTime:string}> {
    const empty = { typingUsers: [] as any[], onlineCount: 0, serverTime: new Date().toISOString() };
    let classId: string;
    try { classId = await this.classBridge.getClassId(inputId); } catch { return empty; }
    const now = Date.now();
    const onlineCutoff = new Date(now - PRESENCE_TTL_MS).toISOString();
    let rows: any[] = [];
    try {
      rows = (await this.db.query(`select user_id,user_name,is_typing,updated_at from lms.chat_presence where class_id = $1 and updated_at > $2`, [classId, onlineCutoff])).rows;
    } catch (e) { this.logger.error('presence read failed', (e as Error).message); return empty; }
    this.db.query(`delete from lms.chat_presence where class_id = $1 and updated_at < $2`, [classId, onlineCutoff]).catch(()=>undefined);
    const typingUsers = rows.filter((r:any)=> r.is_typing && r.user_id !== userId && new Date(r.updated_at).getTime() > now - PRESENCE_TTL_MS/2)
      .map((r:any)=>({ user_id: r.user_id, user_name: r.user_name }));
    return { typingUsers, onlineCount: rows.filter((r:any)=>r.user_id !== userId).length, serverTime: new Date().toISOString() };
  }

  async closePoll(userId: string, pollId: string) {
    const poll = await this.db.maybeOne<any>(`select id, message_id, expires_at from lms.chat_polls where id = $1`, [pollId]);
    if (!poll) throw new NotFoundException('Poll not found');
    const message = await this.db.maybeOne<any>(`select class_id, sender_id from lms.chat_messages where id = $1`, [poll.message_id]);
    if (!message) throw new NotFoundException('Poll message not found');
    if (message.sender_id !== userId) {
      try { await this.classBridge.verifyTeacherByClassId(userId, message.class_id); }
      catch { throw new BadRequestException('Not authorized to close this poll'); }
    }
    if (poll.expires_at && new Date(poll.expires_at).getTime() <= Date.now()) return { status: 'already_closed' };
    await this.db.query(`update lms.chat_polls set expires_at = now() where id = $1`, [pollId]);
    await this.touchMessage(poll.message_id);
    return { status: 'closed' };
  }
}
