import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { SupabaseService } from '../../../../supabase/supabase.service';
import { ClassBridgeService } from './class-bridge.service';
import type { SyllabusUploadFile } from '../../teacher/utils/syllabus-file.util';
import { CreatePostDto, UpdatePostDto, AttachmentDto, PostType } from '../dto/stream.dto';

@Injectable()
export class StreamService {
  constructor(
    private readonly db: DatabaseService,
    private readonly supabase: SupabaseService,
    private readonly classBridge: ClassBridgeService,
  ) {}

  private async resolveClassId(inputId: string): Promise<string> {
    try { return await this.classBridge.getClassId(inputId); }
    catch { throw new NotFoundException('Subject not found'); }
  }

  private async verifyMember(userId: string, classId: string): Promise<void> {
    const subject = await this.db.maybeOne<any>(`select primary_teacher_account_id from lms.subjects where id = $1`, [classId]);
    if (!subject) throw new NotFoundException('Subject not found');
    if (subject.primary_teacher_account_id === userId) return;
    const ts = await this.db.maybeOne(`select id from lms.teacher_subjects where subject_id = $1 and teacher_account_id = $2`, [classId, userId]);
    if (ts) return;
    const enr = await this.db.maybeOne(`select id from lms.student_enrollments where subject_id = $1 and student_account_id = $2`, [classId, userId]);
    if (enr) return;
    throw new ForbiddenException('Not a member of this subject');
  }

  private async getPostForMember(userId: string, postId: string) {
    const post = await this.db.maybeOne<any>(`select id, class_id, teacher_id, allow_comments from lms.class_posts where id = $1`, [postId]);
    if (!post) throw new NotFoundException('Post not found');
    await this.verifyMember(userId, await this.resolveClassId(post.class_id));
    return post;
  }

  private async verifyPostTeacher(userId: string, postId: string) {
    const post = await this.getPostForMember(userId, postId);
    try { await this.classBridge.verifyTeacherByClassId(userId, post.class_id); }
    catch { throw new ForbiddenException('Not authorized to manage this post'); }
    return post;
  }

  async createPost(userId: string, dto: CreatePostDto) {
    const { class_id, type, title, content, allow_comments, poll_options } = dto;
    const classId = await this.resolveClassId(class_id);
    try { await this.classBridge.verifyTeacherByClassId(userId, classId); }
    catch { throw new ForbiddenException('Not authorized to post in this subject'); }

    const isStudy = type === PostType.STUDY_MATERIAL;
    let post: any;
    try {
      post = await this.db.one(
        `insert into lms.class_posts (class_id,teacher_id,type,title,content,allow_comments,unit_id,due_date,semester,section,scheduled_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
        [classId, userId, type, title, content, allow_comments !== false,
         isStudy ? (dto.unit_id ?? null) : null, isStudy ? (dto.due_date ?? null) : null,
         isStudy ? (dto.semester ?? null) : null, isStudy ? (dto.section ?? null) : null,
         (dto as any).scheduled_at ?? null]);
    } catch (e) { throw new BadRequestException((e as Error).message); }

    if (type === PostType.POLL && poll_options?.length) {
      for (const opt of poll_options) {
        await this.db.query(`insert into lms.poll_options (post_id, option_text) values ($1,$2)`, [post.id, opt]);
      }
    }
    return post;
  }

  async getPostsByClass(userId: string, subjectId: string, page = 1, limit = 20) {
    const classId = await this.resolveClassId(subjectId);
    await this.verifyMember(userId, classId);
    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(200, Math.max(1, Number(limit) || 20));
    const offset = (p - 1) * l;

    const totalRow = await this.db.one<{count:string}>(`select count(*)::text as count from lms.class_posts where class_id = $1`, [classId]);
    const total = Number(totalRow.count);

    const posts = (await this.db.query(
      `select cp.*,
              coalesce((select jsonb_agg(to_jsonb(pa)) from lms.post_attachments pa where pa.post_id = cp.id), '[]'::jsonb) as post_attachments,
              (select count(*)::int from lms.post_comments pc where pc.post_id = cp.id) as post_comments_count,
              (select count(*)::int from lms.post_reactions pr where pr.post_id = cp.id) as post_reactions_count,
              coalesce((select jsonb_agg(to_jsonb(po)) from lms.poll_options po where po.post_id = cp.id), '[]'::jsonb) as poll_options,
              case when cp.unit_id is null then null else (select jsonb_build_object('id', su.id, 'name', su.name, 'sort_order', su.sort_order) from lms.syllabus_units su where su.id = cp.unit_id) end as unit
         from lms.class_posts cp
        where cp.class_id = $1
        order by cp.is_pinned desc, cp.created_at desc
        limit $2 offset $3`, [classId, l, offset])).rows;

    const postIds = posts.map((x:any)=>x.id);
    let reacted = new Set<string>();
    if (postIds.length && userId) {
      const rows = (await this.db.query(`select post_id from lms.post_reactions where post_id = any($1::uuid[]) and user_id = $2`, [postIds, userId])).rows;
      reacted = new Set(rows.map((r:any)=>r.post_id));
    }

    return {
      posts: posts.map((post:any)=>({
        ...post,
        post_comments: [{ count: post.post_comments_count }],
        post_reactions: [{ count: post.post_reactions_count }],
        has_reacted: reacted.has(post.id),
      })),
      total, page: p, limit: l, has_more: total > offset + l,
    };
  }

  async updatePost(userId: string, postId: string, dto: UpdatePostDto) {
    await this.verifyPostTeacher(userId, postId);
    const sets: string[] = []; const vals: any[] = []; let i = 1;
    if (dto.title !== undefined) { sets.push(`title = $${i++}`); vals.push(dto.title); }
    if (dto.content !== undefined) { sets.push(`content = $${i++}`); vals.push(dto.content); }
    if (dto.allow_comments !== undefined) { sets.push(`allow_comments = $${i++}`); vals.push(dto.allow_comments); }
    if ((dto as any).is_pinned !== undefined) { sets.push(`is_pinned = $${i++}`); vals.push((dto as any).is_pinned); }
    if (!sets.length) return this.db.one(`select * from lms.class_posts where id = $1`, [postId]);
    vals.push(postId);
    try { return await this.db.one(`update lms.class_posts set ${sets.join(', ')}, updated_at = now() where id = $${i} returning *`, vals); }
    catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async deletePost(userId: string, postId: string) {
    await this.verifyPostTeacher(userId, postId);
    await this.db.query(`delete from lms.post_attachments where post_id = $1`, [postId]).catch(()=>undefined);
    await this.db.query(`delete from lms.post_reactions where post_id = $1`, [postId]).catch(()=>undefined);
    await this.db.query(`delete from lms.poll_votes where poll_option_id in (select id from lms.poll_options where post_id = $1)`, [postId]).catch(()=>undefined);
    await this.db.query(`delete from lms.poll_options where post_id = $1`, [postId]).catch(()=>undefined);
    await this.db.query(`delete from lms.post_comments where post_id = $1`, [postId]).catch(()=>undefined);
    await this.db.query(`delete from lms.class_posts where id = $1`, [postId]);
    return { success: true };
  }

  async createComment(userId: string, postId: string, content: string, parentCommentId?: string) {
    const post = await this.getPostForMember(userId, postId);
    if (!post.allow_comments) throw new BadRequestException('Comments disabled for this post');
    try {
      return await this.db.one(`insert into lms.post_comments (post_id,user_id,parent_comment_id,content) values ($1,$2,$3,$4) returning *`, [postId, userId, parentCommentId || null, content]);
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async getComments(userId: string, postId: string) {
    await this.getPostForMember(userId, postId);
    const rows = (await this.db.query(
      `select pc.*, jsonb_build_object('id', a.id, 'full_name', a.full_name) as users
         from lms.post_comments pc left join core.accounts a on a.id = pc.user_id
        where pc.post_id = $1 order by pc.created_at asc`, [postId])).rows;
    return rows;
  }

  async deleteComment(userId: string, commentId: string) {
    const comment = await this.db.maybeOne<any>(`select user_id, post_id from lms.post_comments where id = $1`, [commentId]);
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.user_id !== userId) throw new ForbiddenException('Not authorized to delete this comment');
    await this.getPostForMember(userId, comment.post_id);
    await this.db.query(`delete from lms.post_comments where id = $1`, [commentId]);
    return { success: true };
  }

  async addReaction(userId: string, postId: string, reactionType: string) {
    await this.getPostForMember(userId, postId);
    const existing = await this.db.maybeOne<any>(`select id from lms.post_reactions where post_id = $1 and user_id = $2 and reaction_type = $3`, [postId, userId, reactionType]);
    if (existing) {
      await this.db.query(`delete from lms.post_reactions where id = $1`, [existing.id]);
      return { success: true, removed: true };
    }
    try {
      const reaction = await this.db.one(`insert into lms.post_reactions (post_id,user_id,reaction_type) values ($1,$2,$3) returning *`, [postId, userId, reactionType]);
      return { reaction, removed: false };
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async getReactions(userId: string, postId: string) {
    await this.getPostForMember(userId, postId);
    return (await this.db.query(
      `select pr.*, jsonb_build_object('id', a.id, 'full_name', a.full_name) as users
         from lms.post_reactions pr left join core.accounts a on a.id = pr.user_id
        where pr.post_id = $1 order by pr.created_at asc`, [postId])).rows;
  }

  async votePoll(userId: string, pollOptionId: string) {
    const pollOption = await this.db.maybeOne<any>(`select post_id from lms.poll_options where id = $1`, [pollOptionId]);
    if (!pollOption) throw new NotFoundException('Poll option not found');
    await this.getPostForMember(userId, pollOption.post_id);
    const existing = await this.db.maybeOne(
      `select pv.id from lms.poll_votes pv join lms.poll_options po on po.id = pv.poll_option_id
        where po.post_id = $1 and pv.student_id = $2 limit 1`, [pollOption.post_id, userId]);
    if (existing) throw new BadRequestException('You have already voted in this poll');
    try {
      return await this.db.one(`insert into lms.poll_votes (poll_option_id, student_id) values ($1,$2) returning *`, [pollOptionId, userId]);
    } catch (e:any) {
      if (e.code === '23505') throw new BadRequestException('You have already voted in this poll');
      throw new BadRequestException(e.message);
    }
  }

  async addAttachment(userId: string, postId: string, dto: AttachmentDto) {
    await this.verifyPostTeacher(userId, postId);
    try {
      return await this.db.one(
        `insert into lms.post_attachments (post_id,file_url,file_name,file_type,mime_type,file_size) values ($1,$2,$3,$4,$4,$5) returning *`,
        [postId, dto.file_url, dto.file_name, dto.file_type, (dto as any).file_size ?? null]);
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async removeAttachment(userId: string, attachmentId: string) {
    const att = await this.db.maybeOne<any>(`select post_id from lms.post_attachments where id = $1`, [attachmentId]);
    if (!att) throw new NotFoundException('Attachment not found');
    await this.verifyPostTeacher(userId, att.post_id);
    await this.db.query(`delete from lms.post_attachments where id = $1`, [attachmentId]);
    return { success: true };
  }

  async getPollResults(userId: string, postId: string) {
    await this.getPostForMember(userId, postId);
    const options = (await this.db.query(
      `select po.*, (select count(*)::int from lms.poll_votes pv where pv.poll_option_id = po.id) as vote_count
         from lms.poll_options po where po.post_id = $1`, [postId])).rows;
    const opts = options.map((o:any)=>({ ...o, poll_votes: [{ count: o.vote_count }] }));
    let userVote: any = null;
    if (opts.length) {
      userVote = await this.db.maybeOne(`select poll_option_id from lms.poll_votes where poll_option_id = any($1::uuid[]) and student_id = $2 limit 1`, [opts.map((o:any)=>o.id), userId]);
    }
    return { options: opts, has_voted: !!userVote, voted_option_id: userVote?.poll_option_id || null };
  }

  async uploadFile(file: SyllabusUploadFile) {
    const bucket = this.supabase.streamBucket();
    const ext = file.originalname.split('.').pop() ?? 'bin';
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    try {
      const { error } = await this.supabase.getAdmin().storage.from(bucket).upload(path, file.buffer, { contentType: file.mimetype, upsert: false });
      if (error) throw error;
    } catch (e) { throw new BadRequestException((e as Error).message); }
    const { data } = this.supabase.getAdmin().storage.from(bucket).getPublicUrl(path);
    return { file_url: data.publicUrl, file_name: file.originalname, file_type: file.mimetype, file_size: file.size };
  }
}
