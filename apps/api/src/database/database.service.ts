import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { databaseUrl } from '../common/utils/env';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;

  constructor(private readonly config: ConfigService) {
    const connectionString = databaseUrl(this.config);

    const sslEnv = this.config.get<string>('DATABASE_SSL');
    const isLocal =
      connectionString.includes('localhost') ||
      connectionString.includes('127.0.0.1');
    const ssl =
      sslEnv === 'false' || isLocal
        ? undefined
        : { rejectUnauthorized: false };

    this.pool = new Pool({
      connectionString,
      ssl,
      max: Number(this.config.get<string>('DB_POOL_MAX') ?? 15),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      options: '-c search_path=core,ops,lms,prep,public',
    });

    this.pool.on('error', (err) => {
      this.logger.warn(`PostgreSQL idle client error: ${err.message}`);
    });
  }

  async onModuleInit() {
    try {
      const client = await this.pool.connect();
      client.release();
      this.logger.log('Connected to PostgreSQL');
    } catch (error) {
      this.logger.error(
        `Database connection failed: ${(error as Error).message}`,
      );
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  async query<T extends QueryResultRow = any>(
    sql: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    const start = Date.now();
    try {
      const result = await this.pool.query<T>(sql, params);
      const duration = Date.now() - start;
      if (duration > 500) {
        this.logger.warn(`Slow query (${duration}ms): ${sql.slice(0, 180)}`);
      }
      return result;
    } catch (error) {
      this.logger.error(
        `Query failed: ${sql.slice(0, 200)} — ${(error as Error).message}`,
      );
      throw error;
    }
  }

  async maybeOne<T extends QueryResultRow = any>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T | null> {
    const result = await this.query<T>(sql, params);
    return result.rows[0] ?? null;
  }

  async one<T extends QueryResultRow = any>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T> {
    const row = await this.maybeOne<T>(sql, params);
    if (!row) {
      throw new Error(`Expected one row but got none: ${sql.slice(0, 180)}`);
    }
    return row;
  }

  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const value = await fn(client);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.query('select 1');
      return true;
    } catch {
      return false;
    }
  }
}
