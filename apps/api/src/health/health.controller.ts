import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';
import { SupabaseService } from '../supabase/supabase.service';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly supabase: SupabaseService,
  ) {}

  @Public()
  @Get()
  async health() {
    const database = await this.db.ping();
    return {
      status: database ? 'ok' : 'degraded',
      service: 'selaura-api',
      version: process.env.npm_package_version ?? '0.1.0',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        database,
        supabase: this.supabase.hasAdmin(),
      },
    };
  }

  @Public()
  @Get('ready')
  async ready() {
    const database = await this.db.ping();
    return {
      ready: database,
      timestamp: new Date().toISOString(),
    };
  }
}
