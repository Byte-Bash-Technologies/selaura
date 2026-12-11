import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { SupabaseService } from '../../../../supabase/supabase.service';
import { ClassBridgeService } from './class-bridge.service';
import { CreateResourceDto, UpdateResourceDto } from '../dto/resource.dto';

@Injectable()
export class ResourceService {
  constructor(
    private readonly db: DatabaseService,
    private readonly supabase: SupabaseService,
    private readonly classBridge: ClassBridgeService,
  ) {}

  async createResource(userId: string, dto: CreateResourceDto) {
    let classId: string;
    try { classId = await this.classBridge.getClassId(dto.class_id); }
    catch { throw new BadRequestException('Subject not found or no teacher assigned'); }
    try { await this.classBridge.verifyTeacherByClassId(userId, classId); }
    catch (e) { throw new BadRequestException((e as Error).message); }
    try {
      return await this.db.one(
        `insert into lms.class_resources
           (class_id,title,description,file_url,file_name,storage_path,mime_type,file_size,type,is_pinned,uploaded_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
        [classId, dto.title, dto.description ?? null, dto.file_url, dto.file_name, dto.storage_path ?? null,
         dto.mime_type ?? null, dto.file_size ?? null, dto.type ?? null, dto.is_pinned || false, userId]);
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async getResourcesByClass(subjectId: string) {
    return (await this.db.query(
      `select * from lms.class_resources where class_id = $1 order by is_pinned desc, created_at desc`, [subjectId])).rows;
  }

  async getResourcesByType(subjectId: string, type: string) {
    return (await this.db.query(
      `select * from lms.class_resources where class_id = $1 and type = $2 order by is_pinned desc, created_at desc`,
      [subjectId, type])).rows;
  }

  async updateResource(userId: string, resourceId: string, dto: UpdateResourceDto) {
    const resource = await this.db.maybeOne<any>(`select uploaded_by, class_id from lms.class_resources where id = $1`, [resourceId]);
    if (!resource) throw new NotFoundException('Resource not found');
    if (resource.uploaded_by !== userId) {
      try { await this.classBridge.verifyTeacherByClassId(userId, resource.class_id); }
      catch (e) { throw new BadRequestException((e as Error).message); }
    }
    const sets: string[] = []; const vals: any[] = []; let i = 1;
    if (dto.title !== undefined) { sets.push(`title = $${i++}`); vals.push(dto.title); }
    if (dto.description !== undefined) { sets.push(`description = $${i++}`); vals.push(dto.description); }
    if (dto.is_pinned !== undefined) { sets.push(`is_pinned = $${i++}`); vals.push(dto.is_pinned); }
    if (!sets.length) return dto;
    vals.push(resourceId);
    try {
      return await this.db.one(`update lms.class_resources set ${sets.join(', ')}, updated_at = now() where id = $${i} returning *`, vals);
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async deleteResource(userId: string, resourceId: string) {
    const resource = await this.db.maybeOne<any>(`select uploaded_by, class_id from lms.class_resources where id = $1`, [resourceId]);
    if (!resource) throw new NotFoundException('Resource not found');
    if (resource.uploaded_by !== userId) {
      try { await this.classBridge.verifyTeacherByClassId(userId, resource.class_id); }
      catch (e) { throw new BadRequestException((e as Error).message); }
    }
    await this.db.query(`delete from lms.class_resources where id = $1`, [resourceId]);
    return { success: true };
  }

  async pinResource(userId: string, resourceId: string) { return this.updateResource(userId, resourceId, { is_pinned: true }); }
  async unpinResource(userId: string, resourceId: string) { return this.updateResource(userId, resourceId, { is_pinned: false }); }

  async searchResources(subjectId: string, query: string) {
    const like = `%${query ?? ''}%`;
    return (await this.db.query(
      `select * from lms.class_resources where class_id = $1 and (title ilike $2 or description ilike $2)
        order by is_pinned desc`, [subjectId, like])).rows;
  }

  async downloadResource(resourceId: string): Promise<{ url: string }> {
    const resource = await this.db.maybeOne<any>(`select file_url, storage_path from lms.class_resources where id = $1`, [resourceId]);
    if (!resource) throw new NotFoundException('Resource not found');
    if (resource.storage_path) {
      try {
        const url = await this.supabase.createSignedDownload('attachments', resource.storage_path, 3600);
        return { url };
      } catch (e) { throw new BadRequestException((e as Error).message); }
    }
    return { url: resource.file_url };
  }

  async getPinnedResources(subjectId: string) {
    return (await this.db.query(
      `select * from lms.class_resources where class_id = $1 and is_pinned = true order by created_at desc`, [subjectId])).rows;
  }
}
