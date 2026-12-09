import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  envFirst,
  supabaseServiceRoleKey,
  supabaseUrl,
} from '../common/utils/env';

@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private readonly adminClient: SupabaseClient | null;
  readonly url: string | null;
  readonly serviceRoleKey: string | null;
  readonly anonKey: string | null;

  constructor(private readonly config: ConfigService) {
    this.url = envFirst(config, 'SUPABASE_URL', 'SELAURA_TARGET_SUPABASE_URL');
    this.serviceRoleKey = this.url ? supabaseServiceRoleKey(config) : null;
    this.anonKey = envFirst(config, 'SUPABASE_ANON_KEY') ?? this.serviceRoleKey;

    if (!this.url || !this.serviceRoleKey) {
      this.logger.warn(
        'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing — storage and auth admin calls will fail',
      );
      this.adminClient = null;
    } else {
      this.adminClient = createClient(this.url, this.serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
  }

  getAdmin(): SupabaseClient {
    if (!this.adminClient) {
      throw new Error('Supabase admin client is not configured');
    }
    return this.adminClient;
  }

  hasAdmin(): boolean {
    return !!this.adminClient;
  }

  private bucket(name: string | undefined, fallback: string): string {
    return name?.trim() || fallback;
  }

  agendasBucket(): string {
    return this.bucket(
      this.config.get<string>('STORAGE_BUCKET_AGENDAS'),
      'agendas',
    );
  }

  signaturesBucket(): string {
    return this.bucket(
      this.config.get<string>('STORAGE_BUCKET_SIGNATURES'),
      'signatures',
    );
  }

  syllabiBucket(): string {
    return this.bucket(
      this.config.get<string>('STORAGE_BUCKET_SYLLABI'),
      'syllabi',
    );
  }

  assignmentsBucket(): string {
    return this.bucket(
      this.config.get<string>('STORAGE_BUCKET_ASSIGNMENTS'),
      'assignment-attachments',
    );
  }

  submissionsBucket(): string {
    return this.bucket(
      this.config.get<string>('STORAGE_BUCKET_SUBMISSIONS'),
      'assignment-submissions',
    );
  }

  chatBucket(): string {
    return this.bucket(
      this.config.get<string>('STORAGE_BUCKET_CHAT'),
      'chat-attachments',
    );
  }

  streamBucket(): string {
    return this.bucket(
      this.config.get<string>('STORAGE_BUCKET_STREAM'),
      'stream-attachments',
    );
  }

  examResourcesBucket(): string {
    return this.bucket(
      this.config.get<string>('STORAGE_BUCKET_EXAM_RESOURCES'),
      'exam-resources',
    );
  }

  async createSignedUpload(
    bucket: string,
    path: string,
    upsert = true,
  ): Promise<{
    bucket: string;
    path: string;
    token: string | null;
    signedUrl: string | null;
  }> {
    const { data, error } = await this.getAdmin()
      .storage.from(bucket)
      .createSignedUploadUrl(path, { upsert });
    if (error) throw error;
    return {
      bucket,
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
    };
  }

  async createSignedDownload(
    bucket: string,
    path: string,
    expiresInSeconds = 900,
  ): Promise<string> {
    const { data, error } = await this.getAdmin()
      .storage.from(bucket)
      .createSignedUrl(path, expiresInSeconds);
    if (error) throw error;
    return data.signedUrl;
  }

  async removeObject(bucket: string, path: string): Promise<void> {
    const { error } = await this.getAdmin().storage.from(bucket).remove([path]);
    // Removing an object that never existed should not break a delete request.
    if (error && !/not found/i.test(error.message)) throw error;
  }

  async objectExists(bucket: string, path: string): Promise<boolean> {
    const slash = path.lastIndexOf('/');
    const prefix = slash === -1 ? '' : path.slice(0, slash);
    const name = slash === -1 ? path : path.slice(slash + 1);
    const { data, error } = await this.getAdmin()
      .storage.from(bucket)
      .list(prefix, { search: name, limit: 100 });
    if (error) return false;
    return (data ?? []).some((item) => item.name === name);
  }
}
