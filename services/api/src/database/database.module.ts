/**
 * The three database planes. Each plane connects with its OWN database role:
 *
 *   AppDb       cafeos_app       tenant plane. Every call runs inside a transaction with a tenant context.
 *   AuthDb      cafeos_auth      identity plane. Login, sessions, tokens, MFA. Cannot read tenant business data.
 *   PlatformDb  cafeos_platform  Super Admin plane. Every call is wrapped in an audited transaction.
 *
 * PrismaClient is created ONLY in this file (an ESLint rule forbids it elsewhere).
 */
import { Global, Inject, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient, PrismaPg } from '@cafeos/database';
import { assertUuid } from '@cafeos/shared-types';
import { APP_CONFIG, type AppConfig } from '../config';

export type Tx = Prisma.TransactionClient;

function createClient(url: string, max: number): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max }) });
}

const TX_OPTIONS = { maxWait: 5000, timeout: 20000 } as const;

/**
 * Refuses to start when the connection role is not running in UTC (see database/bootstrap/01_roles.sql).
 * Prisma's driver adapter mishandles timestamptz in other session time zones, which would silently break
 * every expiry check (sessions, tokens, lockouts).
 */
async function assertUtcSession(client: PrismaClient, plane: string): Promise<void> {
  const rows = await client.$queryRaw<
    Array<{ tz: string }>
  >`select current_setting('TimeZone') as tz`;
  const tz = rows[0]?.tz;
  if (tz !== 'UTC' && tz !== 'Etc/UTC') {
    throw new Error(
      `Database role of the ${plane} plane runs in time zone "${tz}", expected UTC. Re-run database/bootstrap/01_roles.sql.`,
    );
  }
}

@Injectable()
export class AppDb implements OnModuleInit, OnModuleDestroy {
  private readonly client: PrismaClient;

  constructor(@Inject(APP_CONFIG) cfg: AppConfig) {
    this.client = createClient(cfg.databaseUrl, cfg.dbPoolMax);
  }

  onModuleInit(): Promise<void> {
    return assertUtcSession(this.client, 'tenant');
  }

  /**
   * Runs `fn` in a transaction with the tenant context set (transaction-local, so it disappears at
   * COMMIT/ROLLBACK and cannot leak to the next request on a pooled connection).
   * Without a tenant context PostgreSQL row-level security returns no rows (fails closed).
   */
  async withTenant<T>(
    ctx: { tenantId: string; userId: string },
    fn: (tx: Tx) => Promise<T>,
  ): Promise<T> {
    const tenantId = assertUuid(ctx.tenantId, 'tenant id');
    const userId = assertUuid(ctx.userId, 'user id');
    return this.client.$transaction(async (tx) => {
      await tx.$queryRaw`select set_config('app.tenant_id', ${tenantId}, true), set_config('app.user_id', ${userId}, true)`;
      return fn(tx);
    }, TX_OPTIONS);
  }

  /** User-scoped context without a tenant (a customer reading their own data across restaurants). */
  async withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    const id = assertUuid(userId, 'user id');
    return this.client.$transaction(async (tx) => {
      await tx.$queryRaw`select set_config('app.user_id', ${id}, true)`;
      return fn(tx);
    }, TX_OPTIONS);
  }

  async ping(): Promise<void> {
    await this.client.$queryRaw`select 1`;
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}

@Injectable()
export class AuthDb implements OnModuleInit, OnModuleDestroy {
  readonly client: PrismaClient;

  constructor(@Inject(APP_CONFIG) cfg: AppConfig) {
    this.client = createClient(cfg.databaseAuthUrl, cfg.dbPoolMax);
  }

  onModuleInit(): Promise<void> {
    return assertUtcSession(this.client, 'identity');
  }

  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.client.$transaction(fn, TX_OPTIONS);
  }

  async ping(): Promise<void> {
    await this.client.$queryRaw`select 1`;
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}

export interface PlatformActor {
  /** null for system actions (for example the create-super-admin command line tool) */
  userId: string | null;
  requestId?: string;
  ip?: string;
  userAgent?: string | null;
}

export interface PlatformAudit {
  action: string;
  tenantId?: string | null;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class PlatformDb implements OnModuleInit, OnModuleDestroy {
  private readonly client: PrismaClient;

  constructor(@Inject(APP_CONFIG) cfg: AppConfig) {
    this.client = createClient(cfg.databasePlatformUrl, Math.min(cfg.dbPoolMax, 5));
  }

  onModuleInit(): Promise<void> {
    return assertUtcSession(this.client, 'platform');
  }

  /**
   * The ONLY way to use the platform plane. The audit record is written in the same transaction as the
   * operation, so a platform action can never happen without leaving an audit trail (and vice versa).
   */
  async run<T>(
    actor: PlatformActor,
    auditOrFn: PlatformAudit | ((result: T) => PlatformAudit),
    fn: (tx: Tx) => Promise<T>,
  ): Promise<T> {
    return this.client.$transaction(async (tx) => {
      const result = await fn(tx);
      const audit = typeof auditOrFn === 'function' ? auditOrFn(result) : auditOrFn;
      await tx.auditLog.createMany({
        data: [
          {
            tenantId: audit.tenantId ?? null,
            actorUserId: actor.userId,
            actorType: actor.userId ? 'PLATFORM' : 'SYSTEM',
            category: 'PLATFORM',
            action: audit.action,
            outcome: 'SUCCESS',
            targetType: audit.targetType ?? null,
            targetId: audit.targetId ?? null,
            ipAddress: actor.ip ?? null,
            userAgent: actor.userAgent ?? null,
            requestId: actor.requestId ?? null,
            metadata: (audit.metadata ?? {}) as Prisma.InputJsonValue,
          },
        ],
      });
      return result;
    }, TX_OPTIONS);
  }

  /** Read-only platform queries (lists, dashboards). Still on the platform pool, still not reachable from the tenant plane. */
  read<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.client.$transaction(fn, TX_OPTIONS);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}

@Global()
@Module({ providers: [AppDb, AuthDb, PlatformDb], exports: [AppDb, AuthDb, PlatformDb] })
export class DatabaseModule {}
