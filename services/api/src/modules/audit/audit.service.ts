import { Injectable } from '@nestjs/common';
import { Prisma } from '@cafeos/database';
import type { AuditCategory, AuditOutcome } from '@cafeos/shared-types';
import type { z } from 'zod';
import type { auditQuerySchema } from '@cafeos/validation';
import { AppDb, AuthDb, PlatformDb } from '../../database';
import type { TenantCtx } from '../../common';

export interface AuditEvent {
  tenantId?: string | null;
  actorUserId?: string | null;
  actorType: 'USER' | 'PLATFORM' | 'SYSTEM' | 'ANONYMOUS';
  category: AuditCategory;
  action: string;
  outcome?: AuditOutcome;
  targetType?: string;
  targetId?: string;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
  metadata?: Record<string, unknown>;
}

/** Anything that can insert audit rows: a Prisma client or a transaction client of any plane. */
export interface AuditWriter {
  auditLog: { createMany(args: { data: Prisma.AuditLogCreateManyInput[] }): Promise<unknown> };
}

const SECRET_KEY = /pass(word)?|token|secret|authorization|cookie|code|hash|key/i;

/** Audit metadata must never contain secrets, even by mistake. */
export function sanitizeMetadata(
  input: Record<string, unknown> | undefined,
): Prisma.InputJsonObject {
  const out: Record<string, Prisma.InputJsonValue> = {};
  for (const [k, v] of Object.entries(input ?? {})) {
    if (SECRET_KEY.test(k) && !/^(permissionCodes?|roleCodes?)$/i.test(k)) {
      out[k] = '[redacted]';
    } else if (v === null || v === undefined) {
      continue;
    } else if (typeof v === 'object') {
      out[k] = JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
    } else {
      out[k] = v as string | number | boolean;
    }
  }
  return out;
}

export type AuditQuery = z.infer<typeof auditQuerySchema>;

export interface AuditLogItem {
  id: string;
  tenantId: string | null;
  actorUserId: string | null;
  actorType: string;
  category: string;
  action: string;
  outcome: string;
  targetType: string | null;
  targetId: string | null;
  ipAddress: string | null;
  requestId: string | null;
  metadata: unknown;
  createdAt: Date;
}

export interface AuditPage {
  items: AuditLogItem[];
  nextCursor: string | null;
}

@Injectable()
export class AuditService {
  constructor(
    private readonly appDb: AppDb,
    private readonly authDb: AuthDb,
    private readonly platformDb: PlatformDb,
  ) {}

  async write(db: AuditWriter, e: AuditEvent): Promise<void> {
    await db.auditLog.createMany({
      data: [
        {
          tenantId: e.tenantId ?? null,
          actorUserId: e.actorUserId ?? null,
          actorType: e.actorType,
          category: e.category,
          action: e.action,
          outcome: e.outcome ?? 'SUCCESS',
          targetType: e.targetType ?? null,
          targetId: e.targetId ?? null,
          ipAddress: e.ip ?? null,
          userAgent: e.userAgent ?? null,
          requestId: e.requestId ?? null,
          metadata: sanitizeMetadata(e.metadata),
        },
      ],
    });
  }

  /** Identity-plane event (login, MFA, sessions...). Audit failures must never break authentication. */
  async writeAuth(e: AuditEvent): Promise<void> {
    try {
      await this.write(this.authDb.client, e);
    } catch {
      // Intentionally swallowed: the failure is visible in server logs through the DB layer; the user flow continues.
    }
  }

  private filters(q: AuditQuery): Prisma.AuditLogWhereInput {
    return {
      ...(q.category ? { category: q.category } : {}),
      ...(q.action ? { action: q.action } : {}),
      ...(q.actorUserId ? { actorUserId: q.actorUserId } : {}),
      ...(q.from || q.to
        ? {
            createdAt: {
              ...(q.from ? { gte: new Date(q.from) } : {}),
              ...(q.to ? { lte: new Date(q.to) } : {}),
            },
          }
        : {}),
    };
  }

  private static select = {
    id: true,
    tenantId: true,
    actorUserId: true,
    actorType: true,
    category: true,
    action: true,
    outcome: true,
    targetType: true,
    targetId: true,
    ipAddress: true,
    requestId: true,
    metadata: true,
    createdAt: true,
  } as const;

  async listForTenant(ctx: TenantCtx, q: AuditQuery): Promise<AuditPage> {
    const rows = await this.appDb.withTenant(ctx, (tx) =>
      tx.auditLog.findMany({
        where: { tenantId: ctx.tenantId, ...this.filters(q) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: q.limit + 1,
        ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
        select: AuditService.select,
      }),
    );
    return AuditService.page(rows, q.limit);
  }

  async listPlatform(q: AuditQuery): Promise<AuditPage> {
    const rows = await this.platformDb.read((tx) =>
      tx.auditLog.findMany({
        where: this.filters(q),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: q.limit + 1,
        ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
        select: AuditService.select,
      }),
    );
    return AuditService.page(rows, q.limit);
  }

  private static page<T extends { id: string }>(rows: T[], limit: number) {
    const items = rows.slice(0, limit);
    return {
      items,
      nextCursor: rows.length > limit ? (items[items.length - 1]?.id ?? null) : null,
    };
  }
}
