import {
  Injectable,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { SupabaseService } from '../../../supabase/supabase.service';
import type { SyllabusUploadFile } from '../teacher/utils/syllabus-file.util';

const FALLBACK_DIR = '/tmp/edumind-syllabi';

@Injectable()
export class SyllabusStorageService {
  private readonly logger = new Logger(SyllabusStorageService.name);

  constructor(private supabase: SupabaseService) {}

  async savePermanent(
    versionId: string,
    file: SyllabusUploadFile,
  ): Promise<{ absolutePath: string; storedName: string }> {
    const storedName = file.originalname.replace(/[^\w.\-()+ ]/g, '_');
    const storagePath = `${versionId}/${storedName}`;
    const bucket = this.supabase.syllabiBucket();

    // Try Supabase Storage first
    try {
      const { error } = await this.supabase
        .getAdmin()
        .storage.from(bucket)
        .upload(storagePath, file.buffer, {
          contentType: file.mimetype,
          upsert: true,
        });

      if (!error) {
        const { data: publicUrl } = this.supabase
          .getAdmin()
          .storage.from(bucket)
          .getPublicUrl(storagePath);

        this.logger.log(
          `Syllabus file uploaded to Supabase Storage: ${storagePath}`,
        );
        return {
          absolutePath: publicUrl?.publicUrl || storagePath,
          storedName,
        };
      }

      this.logger.warn(
        `Supabase Storage upload failed (${error.message}), falling back to /tmp`,
      );
    } catch (e: any) {
      this.logger.warn(
        `Supabase Storage error (${e.message}), falling back to /tmp`,
      );
    }

    // Fallback: write to /tmp (writable on Render)
    try {
      const dir = join(FALLBACK_DIR, versionId);
      await mkdir(dir, { recursive: true });
      const absolutePath = join(dir, storedName);
      await writeFile(absolutePath, file.buffer);
      this.logger.log(`Syllabus file saved to fallback: ${absolutePath}`);
      return { absolutePath, storedName };
    } catch (e: any) {
      this.logger.error(`All storage methods failed: ${e.message}`);
      throw new InternalServerErrorException(
        `Failed to save syllabus file. Make sure the "${bucket}" bucket exists in Supabase Storage and is set to public, or the server has write access to /tmp.`,
      );
    }
  }
}
