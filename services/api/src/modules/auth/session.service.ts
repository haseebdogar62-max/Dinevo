import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../../config';
import { type ClientMeta, E, randomToken, sha256Hex } from '../../common';
import { AuthDb } from '../../database';
import { AuditService } from '../audit';

const DAY_MS = 86_400_000;

export interface ActiveSession {
  id: string;
  userId: string;
  tenantId: string | null;
  mfaVerifiedAt: Date | null;
  reauthenticatedAt: Date | null;
}

export interface RotatedSession {
  sessionId: string;
  userId: string;
  tenantId: string | null;
  mfaVerified: boolean;
  refreshToken: string;
}

/** Sessions and rotating refresh tokens (identity plane). */
@Injectable()
export class SessionService {
  constructor(
    private readonly db: AuthDb,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
  ) {}

  private deviceHash(meta: ClientMeta & { deviceLabel?: string | null }): string {
    return sha256Hex(`${meta.userAgent ?? ''}|${meta.deviceLabel ?? ''}`).slice(0, 32);
  }

  async create(p: {
    userId: string;
    tenantId: string | null;
    meta: ClientMeta & { deviceLabel?: string | null };
    mfa: boolean;
  }): Promise<{
    sessionId: string;
    refreshToken: string;
    isNewDevice: boolean;
    hadPriorSessions: boolean;
  }> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.cfg.jwt.refreshTtlDays * DAY_MS);
    const deviceHash = this.deviceHash(p.meta);
    const [prior, known] = await Promise.all([
      this.db.client.session.count({ where: { userId: p.userId } }),
      this.db.client.session.count({ where: { userId: p.userId, deviceHash } }),
    ]);
    const sessionId = randomUUID();
    const refreshToken = randomToken();
    await this.db.transaction(async (tx) => {
      await tx.session.createMany({
        data: [
          {
            id: sessionId,
            userId: p.userId,
            tenantId: p.tenantId,
            deviceLabel: p.meta.deviceLabel ?? null,
            userAgent: p.meta.userAgent,
            ipAddress: p.meta.ip,
            deviceHash,
            mfaVerifiedAt: p.mfa ? now : null,
            expiresAt,
          },
        ],
      });
      await tx.refreshToken.createMany({
        data: [
          {
            sessionId,
            userId: p.userId,
            familyId: randomUUID(),
            tokenHash: sha256Hex(refreshToken),
            expiresAt,
          },
        ],
      });
    });
    return { sessionId, refreshToken, isNewDevice: known === 0, hadPriorSessions: prior > 0 };
  }

  /** The session is valid only if it is not revoked, not expired, and the user is still active. */
  async getActive(sessionId: string): Promise<ActiveSession | null> {
    const now = new Date();
    return this.db.client.session.findFirst({
      where: {
        id: sessionId,
        revokedAt: null,
        expiresAt: { gt: now },
        user: { status: 'ACTIVE', deletedAt: null },
      },
      select: {
        id: true,
        userId: true,
        tenantId: true,
        mfaVerifiedAt: true,
        reauthenticatedAt: true,
      },
    });
  }

  /**
   * Refresh token rotation with reuse detection. Every refresh token can be used exactly once.
   * Presenting an already-used token means it was stolen or replayed: the whole session is revoked.
   */
  async rotate(rawToken: string, meta: ClientMeta): Promise<RotatedSession> {
    const tokenHash = sha256Hex(rawToken);
    const token = await this.db.client.refreshToken.findUnique({
      where: { tokenHash },
      include: { session: true },
    });
    if (!token) throw E.invalidRefreshToken();
    const now = new Date();

    if (token.usedAt) {
      await this.handleReuse(token.sessionId, token.familyId, token.userId, meta);
      throw E.invalidRefreshToken();
    }
    if (
      token.revokedAt ||
      token.expiresAt <= now ||
      token.session.revokedAt ||
      token.session.expiresAt <= now
    ) {
      throw E.invalidRefreshToken();
    }

    const next = randomToken();
    const nextExpiry = new Date(
      Math.min(
        now.getTime() + this.cfg.jwt.refreshTtlDays * DAY_MS,
        token.session.expiresAt.getTime(),
      ),
    );
    const consumed = await this.db.transaction(async (tx) => {
      // Atomic "use once": only one concurrent request can flip usedAt from NULL.
      const updated = await tx.refreshToken.updateMany({
        where: { id: token.id, usedAt: null, revokedAt: null },
        data: { usedAt: now },
      });
      if (updated.count !== 1) return false;
      await tx.refreshToken.createMany({
        data: [
          {
            sessionId: token.sessionId,
            userId: token.userId,
            familyId: token.familyId,
            tokenHash: sha256Hex(next),
            parentId: token.id,
            expiresAt: nextExpiry,
          },
        ],
      });
      await tx.session.update({ where: { id: token.sessionId }, data: { lastSeenAt: now } });
      return true;
    });
    if (!consumed) {
      await this.handleReuse(token.sessionId, token.familyId, token.userId, meta);
      throw E.invalidRefreshToken();
    }
    return {
      sessionId: token.sessionId,
      userId: token.userId,
      tenantId: token.session.tenantId,
      mfaVerified: token.session.mfaVerifiedAt !== null,
      refreshToken: next,
    };
  }

  private async handleReuse(
    sessionId: string,
    familyId: string,
    userId: string,
    meta: ClientMeta,
  ): Promise<void> {
    await this.revoke(sessionId, 'refresh_token_reuse');
    await this.db.client.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.writeAuth({
      actorUserId: userId,
      actorType: 'USER',
      category: 'SECURITY',
      action: 'REFRESH_TOKEN_REUSE',
      outcome: 'DENIED',
      targetType: 'session',
      targetId: sessionId,
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }

  async revoke(sessionId: string, reason: string): Promise<void> {
    const now = new Date();
    await this.db.client.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: now, revokedReason: reason },
    });
    await this.db.client.refreshToken.updateMany({
      where: { sessionId, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  /** Revoke a session that belongs to `userId`. Returns false if it does not exist or is not theirs. */
  async revokeOwn(userId: string, sessionId: string, reason: string): Promise<boolean> {
    const s = await this.db.client.session.findFirst({
      where: { id: sessionId, userId, revokedAt: null },
      select: { id: true },
    });
    if (!s) return false;
    await this.revoke(sessionId, reason);
    return true;
  }

  async revokeAllForUser(
    userId: string,
    reason: string,
    exceptSessionId?: string,
  ): Promise<number> {
    const now = new Date();
    const result = await this.db.client.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: now, revokedReason: reason },
    });
    await this.db.client.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { sessionId: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: now },
    });
    return result.count;
  }

  async list(userId: string, currentSessionId: string | null) {
    const rows = await this.db.client.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: 'desc' },
      select: {
        id: true,
        deviceLabel: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        lastSeenAt: true,
        tenantId: true,
      },
    });
    return rows.map((r) => ({ ...r, current: r.id === currentSessionId }));
  }

  async markReauthenticated(sessionId: string): Promise<void> {
    await this.db.client.session.update({
      where: { id: sessionId },
      data: { reauthenticatedAt: new Date() },
    });
  }

  async markMfaVerified(sessionId: string): Promise<void> {
    await this.db.client.session.update({
      where: { id: sessionId },
      data: { mfaVerifiedAt: new Date() },
    });
  }

  async setTenant(sessionId: string, tenantId: string | null): Promise<void> {
    await this.db.client.session.update({ where: { id: sessionId }, data: { tenantId } });
  }
}
