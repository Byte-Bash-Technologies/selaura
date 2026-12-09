import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  EnsureBucketsDto,
  ListObjectsDto,
  SignedDownloadDto,
  SignedUploadDto,
} from './dto/storage.dto';

interface BucketConfig {
  key: string;
  name: string;
  public: boolean;
  fileSizeLimit: number;
}

const SHARED_PREFIX = 'shared/';

/**
 * Files live in project-wide Supabase buckets, so every object path is
 * namespaced by institution: `<institutionId>/...` for tenant files or
 * `shared/...` for content deliberately visible to every tenant.
 *
 * Bucket names are an allowlist resolved through SupabaseService (which
 * supports env overrides) — callers can never address an arbitrary bucket.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(private readonly supabase: SupabaseService) {}

  bucketConfigs(): BucketConfig[] {
    return [
      {
        key: 'agendas',
        name: this.supabase.agendasBucket(),
        public: false,
        fileSizeLimit: 25 * 1024 * 1024,
      },
      {
        key: 'signatures',
        name: this.supabase.signaturesBucket(),
        public: false,
        fileSizeLimit: 2 * 1024 * 1024,
      },
      {
        key: 'syllabi',
        name: this.supabase.syllabiBucket(),
        public: false,
        fileSizeLimit: 25 * 1024 * 1024,
      },
      {
        key: 'assignments',
        name: this.supabase.assignmentsBucket(),
        public: false,
        fileSizeLimit: 50 * 1024 * 1024,
      },
      {
        key: 'submissions',
        name: this.supabase.submissionsBucket(),
        public: false,
        fileSizeLimit: 50 * 1024 * 1024,
      },
      {
        key: 'chat',
        name: this.supabase.chatBucket(),
        public: false,
        fileSizeLimit: 50 * 1024 * 1024,
      },
      {
        key: 'stream',
        name: this.supabase.streamBucket(),
        public: false,
        fileSizeLimit: 50 * 1024 * 1024,
      },
      {
        key: 'exam_resources',
        name: this.supabase.examResourcesBucket(),
        public: false,
        fileSizeLimit: 25 * 1024 * 1024,
      },
    ];
  }

  async listBuckets() {
    const configs = this.bucketConfigs();
    const existing = await this.existingBucketNames();
    return {
      data: configs.map((config) => ({
        key: config.key,
        name: config.name,
        public: config.public,
        fileSizeLimit: config.fileSizeLimit,
        exists: existing.has(config.name),
      })),
    };
  }

  async ensureBuckets(user: AuthUser, dto: EnsureBucketsDto) {
    const configs = this.bucketConfigs();
    const requested =
      dto.buckets && dto.buckets.length > 0
        ? dto.buckets.map((bucket) => this.resolveBucket(bucket))
        : configs;
    const existing = await this.existingBucketNames();
    const created: string[] = [];
    const alreadyPresent: string[] = [];

    for (const config of requested) {
      if (existing.has(config.name)) {
        alreadyPresent.push(config.name);
        continue;
      }
      const { error } = await this.supabase.getAdmin().storage.createBucket(
        config.name,
        {
          public: config.public,
          fileSizeLimit: config.fileSizeLimit,
        },
      );
      if (error && !/already exists|duplicate/i.test(error.message)) {
        throw new BadRequestException(
          `Could not create bucket "${config.name}": ${error.message}`,
        );
      }
      created.push(config.name);
    }

    this.logger.log(
      `Storage buckets ensured by ${user.accountId}: created=[${created.join(
        ', ',
      )}] existing=[${alreadyPresent.join(', ')}]`,
    );
    return { created, alreadyPresent };
  }

  async signedDownload(user: AuthUser, dto: SignedDownloadDto) {
    const config = this.resolveBucket(dto.bucket);
    const path = this.assertTenantPath(user, dto.path);
    const expiresInSeconds = dto.expiresInSeconds ?? 900;
    const signedUrl = await this.supabase.createSignedDownload(
      config.name,
      path,
      expiresInSeconds,
    );
    return { bucket: config.name, path, signedUrl, expiresInSeconds };
  }

  async signedUpload(user: AuthUser, dto: SignedUploadDto) {
    const config = this.resolveBucket(dto.bucket);
    const path = this.assertTenantPath(user, dto.path);
    return this.supabase.createSignedUpload(
      config.name,
      path,
      dto.upsert !== false,
    );
  }

  async publicUrl(user: AuthUser, bucket: string, path: string) {
    const config = this.resolveBucket(bucket);
    const safePath = this.assertTenantPath(user, path);
    const { data } = this.supabase
      .getAdmin()
      .storage.from(config.name)
      .getPublicUrl(safePath);
    return {
      bucket: config.name,
      path: safePath,
      publicUrl: data.publicUrl,
      bucketIsPublic: config.public,
    };
  }

  async objectExists(user: AuthUser, bucket: string, path: string) {
    const config = this.resolveBucket(bucket);
    const safePath = this.assertTenantPath(user, path);
    const exists = await this.supabase.objectExists(config.name, safePath);
    return { bucket: config.name, path: safePath, exists };
  }

  async removeObject(user: AuthUser, bucket: string, path: string) {
    const config = this.resolveBucket(bucket);
    const safePath = this.assertTenantPath(user, path);
    await this.supabase.removeObject(config.name, safePath);
    return { bucket: config.name, path: safePath, removed: true };
  }

  async listObjects(user: AuthUser, dto: ListObjectsDto) {
    const config = this.resolveBucket(dto.bucket);
    const defaultPrefix = this.defaultPrefix(user);
    const prefix = this.assertTenantPath(
      user,
      dto.prefix?.trim() || defaultPrefix,
      { allowFolder: true },
    );
    const { data, error } = await this.supabase
      .getAdmin()
      .storage.from(config.name)
      .list(prefix, {
        limit: dto.limit ?? 100,
        offset: dto.offset ?? 0,
        search: dto.search?.trim() || undefined,
        sortBy: dto.sortBy
          ? { column: dto.sortBy, order: 'asc' }
          : undefined,
      });
    if (error) {
      throw new BadRequestException(
        `Could not list objects in "${config.name}": ${error.message}`,
      );
    }
    return { bucket: config.name, prefix, data: data ?? [] };
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private resolveBucket(name: string): BucketConfig {
    const normalized = `${name ?? ''}`.trim();
    const config = this.bucketConfigs().find(
      (candidate) =>
        candidate.name === normalized || candidate.key === normalized,
    );
    if (!config) {
      throw new BadRequestException(
        `Unknown storage bucket. Allowed: ${this.bucketConfigs()
          .map((candidate) => candidate.name)
          .join(', ')}`,
      );
    }
    return config;
  }

  private defaultPrefix(user: AuthUser): string {
    return user.institutionId ? `${user.institutionId}/` : SHARED_PREFIX;
  }

  private allowedPrefixes(user: AuthUser): string[] {
    const prefixes = [SHARED_PREFIX];
    if (user.institutionId) prefixes.unshift(`${user.institutionId}/`);
    return prefixes;
  }

  private assertTenantPath(
    user: AuthUser,
    rawPath: string,
    options: { allowFolder?: boolean } = {},
  ): string {
    const path = `${rawPath ?? ''}`.trim();
    if (!path) throw new BadRequestException('A storage path is required');
    if (
      path.startsWith('/') ||
      path.includes('\\') ||
      path.split('/').some((segment) => segment === '..' || segment === '.')
    ) {
      throw new BadRequestException('Invalid storage path');
    }

    const prefixes = this.allowedPrefixes(user);
    const inAllowedPrefix = prefixes.some((prefix) => path.startsWith(prefix));
    if (!inAllowedPrefix) {
      throw new ForbiddenException(
        `Storage paths must live under ${prefixes.join(' or ')}`,
      );
    }

    if (!options.allowFolder && path.endsWith('/')) {
      throw new BadRequestException('A file path, not a folder, is required');
    }
    if (options.allowFolder && !path.endsWith('/') && path !== SHARED_PREFIX) {
      // Listing without a trailing slash is treated as a folder anyway, but
      // normalize so object keys never collide with folder listings.
      return `${path}/`;
    }
    return path;
  }

  private async existingBucketNames(): Promise<Set<string>> {
    const { data, error } = await this.supabase
      .getAdmin()
      .storage.listBuckets();
    if (error) {
      throw new BadRequestException(
        `Could not list storage buckets: ${error.message}`,
      );
    }
    return new Set((data ?? []).map((bucket) => bucket.name));
  }
}
