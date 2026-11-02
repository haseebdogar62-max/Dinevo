import {
  CanActivate,
  ExecutionContext,
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../config';
import { sha256Hex } from './crypto';
import { RATE_LIMIT_KEY, type RateLimitOptions, type RateLimitRule } from './decorators';
import { ERROR_CODES } from '@cafeos/shared-types';
import { AppError, E } from './errors';
import { RedisService } from './redis.module';
import type { AuthedRequest } from './request';

interface Hit {
  count: number;
  resetMs: number;
}

export interface RateLimitStore {
  hit(key: string, windowMs: number): Promise<Hit>;
}

class MemoryStore implements RateLimitStore {
  private readonly map = new Map<string, { count: number; expires: number }>();
  async hit(key: string, windowMs: number): Promise<Hit> {
    const now = Date.now();
    const cur = this.map.get(key);
    if (!cur || cur.expires <= now) {
      this.map.set(key, { count: 1, expires: now + windowMs });
      return { count: 1, resetMs: windowMs };
    }
    cur.count += 1;
    return { count: cur.count, resetMs: cur.expires - now };
  }
}

class RedisStore implements RateLimitStore {
  constructor(private readonly redis: NonNullable<RedisService['client']>) {}
  async hit(key: string, windowMs: number): Promise<Hit> {
    const res = await this.redis.multi().incr(key).pexpire(key, windowMs, 'NX').pttl(key).exec();
    const count = Number(res?.[0]?.[1] ?? 0);
    const ttl = Number(res?.[2]?.[1] ?? windowMs);
    return { count, resetMs: ttl > 0 ? ttl : windowMs };
  }
}

export const GLOBAL_RULE: RateLimitOptions = {
  name: 'global',
  rules: [{ by: 'ip', limit: 600, windowSec: 60 }],
};

@Injectable()
export class RateLimiter {
  private readonly logger = new Logger('RateLimiter');
  private readonly store: RateLimitStore;
  constructor(
    redis: RedisService,
    @Inject(APP_CONFIG) readonly cfg: AppConfig,
  ) {
    this.store = redis.client ? new RedisStore(redis.client) : new MemoryStore();
    if (!redis.client)
      this.logger.warn('REDIS_URL not set: using an in-memory rate limiter (single instance only)');
  }

  /** Records one hit. Returns the first rule that was exceeded, or null. */
  async consume(
    options: RateLimitOptions,
    ip: string,
    email?: string,
  ): Promise<{ rule: RateLimitRule; retryAfterSec: number; remaining: number } | null> {
    let worst: { rule: RateLimitRule; retryAfterSec: number; remaining: number } | null = null;
    for (const rule of options.rules) {
      let subject: string;
      if (rule.by === 'ip') subject = `ip:${ip}`;
      else if (email) subject = `email:${sha256Hex(email.trim().toLowerCase()).slice(0, 32)}`;
      else continue;
      const key = `rl:${options.name}:${rule.windowSec}:${subject}`;
      const { count, resetMs } = await this.store.hit(key, rule.windowSec * 1000);
      if (count > rule.limit) return { rule, retryAfterSec: resetMs / 1000, remaining: 0 };
      const remaining = rule.limit - count;
      if (!worst || remaining < worst.remaining)
        worst = { rule, retryAfterSec: resetMs / 1000, remaining };
    }
    return null;
  }
}

/** Global guard. Applies the route's rate limit rules plus a generous global per-IP limit. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly limiterLogger = new Logger('RateLimitGuard');

  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: RateLimiter,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.cfg.rateLimitEnabled) return true;
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const res = context.switchToHttp().getResponse<Response>();
    const routeRule = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
    const body = req.body as { email?: unknown } | undefined;
    const email = typeof body?.email === 'string' ? body.email : undefined;
    const ip = req.ip ?? 'unknown';
    for (const options of routeRule ? [routeRule, GLOBAL_RULE] : [GLOBAL_RULE]) {
      try {
        const exceeded = await this.limiter.consume(options, ip, email);
        if (exceeded) {
          res.set('RateLimit-Limit', String(exceeded.rule.limit));
          res.set('RateLimit-Remaining', '0');
          throw E.rateLimited(exceeded.retryAfterSec);
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'Error' && !('status' in err)) {
          // store failure (for example Redis is down)
          if (options.failClosed)
            throw new AppError(503, ERROR_CODES.INTERNAL, 'Service temporarily unavailable');
          this.limiterLogger.warn(`rate limit store error (allowing request): ${err.message}`);
          continue;
        }
        throw err;
      }
    }
    return true;
  }
}

@Global()
@Module({ providers: [RateLimiter, RateLimitGuard], exports: [RateLimiter, RateLimitGuard] })
export class RateLimitModule {}
