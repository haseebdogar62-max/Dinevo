import { Controller, Get, Module, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppError, Public, RedisService } from '../../common';
import { AppDb, AuthDb } from '../../database';
import { ERROR_CODES } from '@cafeos/shared-types';

/** Liveness and readiness probes. They never expose versions, hostnames, tenant data or error details. */
@ApiTags('health')
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(
    private readonly appDb: AppDb,
    private readonly authDb: AuthDb,
    private readonly redis: RedisService,
  ) {}

  @Get('live')
  @Public()
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  @Public()
  async ready() {
    const checks = await Promise.all([
      this.appDb.ping().then(
        () => true,
        () => false,
      ),
      this.authDb.ping().then(
        () => true,
        () => false,
      ),
      this.redis.ping(),
    ]);
    if (checks.some((ok) => !ok)) throw new AppError(503, ERROR_CODES.INTERNAL, 'Not ready');
    return { status: 'ready' };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
