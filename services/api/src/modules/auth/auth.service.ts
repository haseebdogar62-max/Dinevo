import { Inject, Injectable } from '@nestjs/common';
import { evaluatePasswordPolicy } from '@cafeos/business-rules';
import type { PlatformRole } from '@cafeos/shared-types';
import type { z } from 'zod';
import type { loginSchema, mfaVerifySchema, registerSchema } from '@cafeos/validation';
import { APP_CONFIG, type AppConfig } from '../../config';
import { type ClientMeta, E, Mailer, type Principal, sha256Hex } from '../../common';
import { AuthDb } from '../../database';
import { AuditService } from '../audit';
import { AccessService, type MembershipSummary } from './access.service';
import { IdentityService } from './identity.service';
import { MfaService } from './mfa.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { TokenService } from './token.service';

export interface UserSummary {
  id: string;
  email: string;
  displayName: string;
  locale: string;
  mfaEnabled: boolean;
  platformRole: PlatformRole | null;
}

export interface AuthenticatedResult {
  status: 'AUTHENTICATED';
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  activeTenantId: string | null;
  user: UserSummary;
  memberships: MembershipSummary[];
}

export type LoginResult =
  | AuthenticatedResult
  | { status: 'MFA_REQUIRED'; mfaToken: string; methods: Array<'totp' | 'backup_code'> }
  | { status: 'MFA_ENROLLMENT_REQUIRED'; enrollToken: string };

const MINUTE = 60_000;
const RESET_TTL_MS = 30 * MINUTE;

type LoginInput = z.infer<typeof loginSchema>;
type RegisterInput = z.infer<typeof registerSchema>;
type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;

interface UserRow {
  id: string;
  email: string;
  displayName: string;
  locale: string;
  status: string;
  mfaEnabled: boolean;
  passwordHash: string | null;
  failedLoginCount: number;
  lockedUntil: Date | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: AuthDb,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly sessions: SessionService,
    private readonly mfa: MfaService,
    private readonly access: AccessService,
    private readonly identity: IdentityService,
    private readonly audit: AuditService,
    private readonly mailer: Mailer,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
  ) {}

  // ------------------------------------------------------------------ registration

  /** Always answers the same way, so the response does not reveal whether an email is already registered. */
  async register(input: RegisterInput, meta: ClientMeta): Promise<void> {
    const policy = evaluatePasswordPolicy(input.password, {
      email: input.email,
      displayName: input.displayName,
    });
    if (!policy.ok) throw E.weakPassword(policy.problems);
    const existing = await this.db.client.user.findFirst({
      where: { email: input.email, deletedAt: null },
      select: { id: true },
    });
    if (existing) {
      await this.passwords.dummyVerify(input.password);
      await this.mailer.send({
        to: input.email,
        template: 'already_registered',
        data: { link: `${this.cfg.appWebUrl}/login` },
      });
      return;
    }
    const passwordHash = await this.passwords.hash(input.password);
    const created = await this.db.client.user.create({
      data: {
        email: input.email,
        displayName: input.displayName,
        locale: input.locale ?? 'en',
        passwordHash,
        status: 'ACTIVE',
        passwordChangedAt: new Date(),
      },
      select: { id: true },
    });
    await this.audit.writeAuth({
      actorUserId: created.id,
      actorType: 'USER',
      category: 'AUTH',
      action: 'REGISTER',
      targetType: 'user',
      targetId: created.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }

  // ------------------------------------------------------------------ login

  async login(input: LoginInput, meta: ClientMeta): Promise<LoginResult> {
    const user = await this.findUser(input.email);
    const now = new Date();
    if (
      !user ||
      !user.passwordHash ||
      user.status !== 'ACTIVE' ||
      (user.lockedUntil && user.lockedUntil > now)
    ) {
      await this.passwords.dummyVerify(input.password);
      await this.audit.writeAuth({
        actorUserId: user?.id ?? null,
        actorType: 'ANONYMOUS',
        category: 'AUTH',
        action:
          user?.lockedUntil && user.lockedUntil > now ? 'LOGIN_BLOCKED_LOCKED' : 'LOGIN_FAILED',
        outcome: 'FAILURE',
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { reason: user ? 'not_allowed' : 'unknown_user' },
      });
      throw E.invalidCredentials();
    }
    if (!(await this.passwords.verify(user.passwordHash, input.password))) {
      await this.registerFailure(user, meta, 'LOGIN_FAILED');
      throw E.invalidCredentials();
    }
    await this.clearFailures(user.id, user.passwordHash, input.password);

    if (user.mfaEnabled) {
      return {
        status: 'MFA_REQUIRED',
        mfaToken: await this.tokens.signChallenge('mfa', user.id),
        methods: ['totp', 'backup_code'],
      };
    }
    if (await this.access.isMfaMandatory(user.id)) {
      await this.audit.writeAuth({
        actorUserId: user.id,
        actorType: 'USER',
        category: 'SECURITY',
        action: 'MFA_ENROLLMENT_REQUIRED',
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
      });
      return {
        status: 'MFA_ENROLLMENT_REQUIRED',
        enrollToken: await this.tokens.signChallenge('enroll', user.id),
      };
    }
    return this.completeLogin(user, meta, {
      mfa: false,
      tenantId: input.tenantId,
      deviceLabel: input.deviceLabel,
    });
  }

  async verifyMfa(input: MfaVerifyInput, meta: ClientMeta): Promise<AuthenticatedResult> {
    const claims = await this.tokens.verify(input.mfaToken, ['mfa']);
    const user = await this.findUserById(claims.sub);
    const now = new Date();
    if (!user || user.status !== 'ACTIVE' || (user.lockedUntil && user.lockedUntil > now))
      throw E.invalidCredentials();
    try {
      const factor = await this.mfa.verifyLogin(user.id, {
        code: input.code,
        backupCode: input.backupCode,
      });
      await this.audit.writeAuth({
        actorUserId: user.id,
        actorType: 'USER',
        category: 'AUTH',
        action: 'MFA_VERIFIED',
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { factor },
      });
      if (factor === 'backup') {
        await this.audit.writeAuth({
          actorUserId: user.id,
          actorType: 'USER',
          category: 'SECURITY',
          action: 'BACKUP_CODE_USED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          requestId: meta.requestId,
        });
      }
    } catch (err) {
      await this.registerFailure(user, meta, 'MFA_FAILED');
      throw err;
    }
    return this.completeLogin(user, meta, {
      mfa: true,
      tenantId: input.tenantId,
      deviceLabel: input.deviceLabel,
    });
  }

  private async completeLogin(
    user: UserRow,
    meta: ClientMeta,
    opts: { mfa: boolean; tenantId?: string; deviceLabel?: string },
  ): Promise<AuthenticatedResult> {
    const memberships = await this.access.listMemberships(user.id);
    let tenantId: string | null = null;
    if (opts.tenantId) {
      if (!memberships.some((m) => m.tenantId === opts.tenantId)) throw E.forbidden();
      tenantId = opts.tenantId;
    } else if (memberships.length === 1) {
      tenantId = memberships[0]?.tenantId ?? null;
    }
    const created = await this.sessions.create({
      userId: user.id,
      tenantId,
      meta: { ...meta, deviceLabel: opts.deviceLabel ?? null },
      mfa: opts.mfa,
    });
    await this.db.client.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.audit.writeAuth({
      tenantId,
      actorUserId: user.id,
      actorType: 'USER',
      category: 'AUTH',
      action: 'LOGIN_SUCCESS',
      targetType: 'session',
      targetId: created.sessionId,
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
      metadata: { mfa: opts.mfa },
    });
    if (created.hadPriorSessions && created.isNewDevice) {
      await this.audit.writeAuth({
        tenantId,
        actorUserId: user.id,
        actorType: 'USER',
        category: 'SECURITY',
        action: 'LOGIN_SUSPICIOUS',
        outcome: 'SUCCESS',
        targetType: 'session',
        targetId: created.sessionId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { reason: 'new_device' },
      });
      await this.mailer
        .send({ to: user.email, template: 'suspicious_login', data: { ip: meta.ip } })
        .catch(() => undefined);
    }
    return this.buildResult(
      user,
      created.sessionId,
      created.refreshToken,
      tenantId,
      opts.mfa,
      memberships,
    );
  }

  private async buildResult(
    user: UserRow,
    sessionId: string,
    refreshToken: string,
    tenantId: string | null,
    mfa: boolean,
    memberships?: MembershipSummary[],
  ): Promise<AuthenticatedResult> {
    const [platformRole, list] = await Promise.all([
      this.access.platformRole(user.id),
      memberships ?? this.access.listMemberships(user.id),
    ]);
    const accessToken = await this.tokens.signAccess({
      userId: user.id,
      sessionId,
      tenantId,
      amr: mfa ? ['pwd', 'mfa'] : ['pwd'],
    });
    return {
      status: 'AUTHENTICATED',
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.tokens.accessTtlSeconds,
      activeTenantId: tenantId,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        locale: user.locale,
        mfaEnabled: user.mfaEnabled || mfa,
        platformRole,
      },
      memberships: list,
    };
  }

  // ------------------------------------------------------------------ refresh / logout / sessions

  async refresh(refreshToken: string, meta: ClientMeta): Promise<AuthenticatedResult> {
    const rotated = await this.sessions.rotate(refreshToken, meta);
    const user = await this.findUserById(rotated.userId);
    if (!user || user.status !== 'ACTIVE') {
      await this.sessions.revoke(rotated.sessionId, 'user_inactive');
      throw E.invalidRefreshToken();
    }
    if (!user.mfaEnabled && (await this.access.isMfaMandatory(user.id))) {
      await this.sessions.revoke(rotated.sessionId, 'mfa_required');
      throw E.mfaEnrollmentRequired();
    }
    let tenantId = rotated.tenantId;
    if (tenantId) {
      const memberships = await this.access.listMemberships(user.id);
      if (!memberships.some((m) => m.tenantId === tenantId)) {
        tenantId = null;
        await this.sessions.setTenant(rotated.sessionId, null);
      }
    }
    return this.buildResult(
      user,
      rotated.sessionId,
      rotated.refreshToken,
      tenantId,
      rotated.mfaVerified,
    );
  }

  async logout(p: Principal, meta: ClientMeta): Promise<void> {
    if (!p.sessionId) return;
    await this.sessions.revoke(p.sessionId, 'logout');
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: p.userId,
      actorType: 'USER',
      category: 'AUTH',
      action: 'LOGOUT',
      targetType: 'session',
      targetId: p.sessionId,
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }

  async logoutAll(p: Principal, meta: ClientMeta): Promise<number> {
    const count = await this.sessions.revokeAllForUser(p.userId, 'logout_all');
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: p.userId,
      actorType: 'USER',
      category: 'AUTH',
      action: 'LOGOUT_ALL',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
      metadata: { sessions: count },
    });
    return count;
  }

  async revokeSession(p: Principal, sessionId: string, meta: ClientMeta): Promise<void> {
    const ok = await this.sessions.revokeOwn(p.userId, sessionId, 'revoked_by_user');
    if (!ok) throw E.notFound('Session');
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: p.userId,
      actorType: 'USER',
      category: 'AUTH',
      action: 'SESSION_REVOKED',
      targetType: 'session',
      targetId: sessionId,
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }

  async switchTenant(
    p: Principal,
    tenantId: string,
    meta: ClientMeta,
  ): Promise<{ accessToken: string; expiresIn: number; activeTenantId: string }> {
    if (!p.sessionId) throw E.unauthenticated();
    await this.access.loadTenantContext(p.userId, tenantId);
    await this.sessions.setTenant(p.sessionId, tenantId);
    await this.audit.writeAuth({
      tenantId,
      actorUserId: p.userId,
      actorType: 'USER',
      category: 'AUTH',
      action: 'TENANT_SWITCHED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    const accessToken = await this.tokens.signAccess({
      userId: p.userId,
      sessionId: p.sessionId,
      tenantId,
      amr: p.mfaVerified ? ['pwd', 'mfa'] : ['pwd'],
    });
    return { accessToken, expiresIn: this.tokens.accessTtlSeconds, activeTenantId: tenantId };
  }

  // ------------------------------------------------------------------ step-up

  /** Step-up: confirm the password (and a code if MFA is on). Marks the session as freshly re-authenticated. */
  async reauthenticate(
    p: Principal,
    input: { password: string; code?: string },
    meta: ClientMeta,
  ): Promise<{ reauthenticatedUntil: string }> {
    if (!p.sessionId) throw E.unauthenticated();
    const user = await this.findUserById(p.userId);
    if (!user || !user.passwordHash || (user.lockedUntil && user.lockedUntil > new Date()))
      throw E.invalidCredentials();
    if (!(await this.passwords.verify(user.passwordHash, input.password))) {
      await this.registerFailure(user, meta, 'REAUTH_FAILED');
      throw E.invalidCredentials();
    }
    if (user.mfaEnabled) {
      if (!input.code) throw E.badRequest('A verification code is required');
      try {
        const isBackup = !/^\d{6}$/.test(input.code);
        await this.mfa.verifyLogin(
          user.id,
          isBackup ? { backupCode: input.code } : { code: input.code },
        );
      } catch (err) {
        await this.registerFailure(user, meta, 'REAUTH_FAILED');
        throw err;
      }
    }
    await this.sessions.markReauthenticated(p.sessionId);
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: p.userId,
      actorType: 'USER',
      category: 'AUTH',
      action: 'REAUTH_SUCCESS',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return { reauthenticatedUntil: new Date(Date.now() + 5 * MINUTE).toISOString() };
  }

  // ------------------------------------------------------------------ passwords

  async forgotPassword(email: string, meta: ClientMeta): Promise<void> {
    const user = await this.db.client.user.findFirst({
      where: { email, deletedAt: null, status: { in: ['ACTIVE', 'PENDING'] } },
      select: { id: true },
    });
    if (!user) return;
    await this.db.client.passwordReset.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    const token = await this.identity.issueToken(
      this.db.client,
      user.id,
      'RESET',
      RESET_TTL_MS,
      meta.ip,
    );
    await this.mailer.send({
      to: email,
      template: 'password_reset',
      data: {
        token,
        link: `${this.cfg.appWebUrl}/reset-password?token=${token}`,
        expiresInMinutes: '30',
      },
    });
    await this.audit.writeAuth({
      actorUserId: user.id,
      actorType: 'USER',
      category: 'AUTH',
      action: 'PASSWORD_RESET_REQUESTED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }

  /** Single-use token. Also completes invitations: a PENDING user becomes ACTIVE and invited memberships activate. */
  async resetPassword(token: string, newPassword: string, meta: ClientMeta): Promise<void> {
    const tokenHash = sha256Hex(token);
    const reset = await this.db.client.passwordReset.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, email: true, displayName: true, status: true } } },
    });
    if (!reset || reset.usedAt || reset.expiresAt <= new Date() || reset.user.status === 'DISABLED')
      throw E.invalidToken();
    const policy = evaluatePasswordPolicy(newPassword, {
      email: reset.user.email,
      displayName: reset.user.displayName,
    });
    if (!policy.ok) throw E.weakPassword(policy.problems);
    const passwordHash = await this.passwords.hash(newPassword);
    const now = new Date();
    const ok = await this.db.transaction(async (tx) => {
      const used = await tx.passwordReset.updateMany({
        where: { id: reset.id, usedAt: null },
        data: { usedAt: now },
      });
      if (used.count !== 1) return false;
      await tx.user.update({
        where: { id: reset.userId },
        data: {
          passwordHash,
          passwordChangedAt: now,
          failedLoginCount: 0,
          lockedUntil: null,
          status: 'ACTIVE',
          emailVerifiedAt: now,
        },
      });
      await tx.membership.updateMany({
        where: { userId: reset.userId, status: 'INVITED' },
        data: { status: 'ACTIVE', joinedAt: now },
      });
      return true;
    });
    if (!ok) throw E.invalidToken();
    await this.sessions.revokeAllForUser(reset.userId, 'password_reset');
    await this.audit.writeAuth({
      actorUserId: reset.userId,
      actorType: 'USER',
      category: 'AUTH',
      action: reset.purpose === 'INVITE' ? 'INVITE_ACCEPTED' : 'PASSWORD_RESET_COMPLETED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }

  async changePassword(
    p: Principal,
    input: { currentPassword: string; newPassword: string },
    meta: ClientMeta,
  ): Promise<void> {
    const user = await this.findUserById(p.userId);
    if (!user || !user.passwordHash) throw E.invalidCredentials();
    if (!(await this.passwords.verify(user.passwordHash, input.currentPassword))) {
      await this.registerFailure(user, meta, 'PASSWORD_CHANGE_FAILED');
      throw E.invalidCredentials();
    }
    const policy = evaluatePasswordPolicy(input.newPassword, {
      email: user.email,
      displayName: user.displayName,
    });
    if (!policy.ok) throw E.weakPassword(policy.problems);
    await this.db.client.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await this.passwords.hash(input.newPassword),
        passwordChangedAt: new Date(),
      },
    });
    await this.sessions.revokeAllForUser(user.id, 'password_changed', p.sessionId ?? undefined);
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: user.id,
      actorType: 'USER',
      category: 'SECURITY',
      action: 'PASSWORD_CHANGED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }

  // ------------------------------------------------------------------ MFA management

  async beginMfaEnrollment(p: Principal): Promise<{ secret: string; otpauthUrl: string }> {
    const user = await this.findUserById(p.userId);
    if (!user) throw E.unauthenticated();
    return this.mfa.beginEnrollment(user.id, user.email);
  }

  /** With an enrolment token (first login of a mandatory-MFA user) this also completes the login. */
  async activateMfa(
    p: Principal,
    code: string,
    meta: ClientMeta,
    deviceLabel?: string,
  ): Promise<{ backupCodes: string[]; session?: AuthenticatedResult }> {
    const user = await this.findUserById(p.userId);
    if (!user) throw E.unauthenticated();
    if (user.lockedUntil && user.lockedUntil > new Date()) throw E.invalidCredentials();
    let backupCodes: string[];
    try {
      backupCodes = await this.mfa.activate(user.id, code);
    } catch (err) {
      await this.registerFailure(user, meta, 'MFA_FAILED');
      throw err;
    }
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: user.id,
      actorType: 'USER',
      category: 'SECURITY',
      action: 'MFA_ENABLED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    if (p.tokenType === 'enroll') {
      const session = await this.completeLogin({ ...user, mfaEnabled: true }, meta, {
        mfa: true,
        deviceLabel,
      });
      return { backupCodes, session };
    }
    if (p.sessionId) await this.sessions.markMfaVerified(p.sessionId);
    return { backupCodes };
  }

  async regenerateBackupCodes(p: Principal, meta: ClientMeta): Promise<string[]> {
    const codes = await this.mfa.replaceBackupCodes(p.userId);
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: p.userId,
      actorType: 'USER',
      category: 'SECURITY',
      action: 'BACKUP_CODES_REGENERATED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return codes;
  }

  async disableMfa(p: Principal, meta: ClientMeta): Promise<void> {
    if (await this.access.isMfaMandatory(p.userId))
      throw E.forbidden('MFA cannot be disabled for this account');
    await this.mfa.disable(p.userId);
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: p.userId,
      actorType: 'USER',
      category: 'SECURITY',
      action: 'MFA_DISABLED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }

  // ------------------------------------------------------------------ helpers

  private findUser(email: string): Promise<UserRow | null> {
    return this.db.client.user.findFirst({ where: { email, deletedAt: null } });
  }

  private findUserById(id: string): Promise<UserRow | null> {
    return this.db.client.user.findFirst({ where: { id, deletedAt: null } });
  }

  /** Counts a failure atomically and locks the account for a while after too many. */
  private async registerFailure(user: UserRow, meta: ClientMeta, action: string): Promise<void> {
    const updated = await this.db.client.user.update({
      where: { id: user.id },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true },
    });
    await this.audit.writeAuth({
      actorUserId: user.id,
      actorType: 'ANONYMOUS',
      category: 'AUTH',
      action,
      outcome: 'FAILURE',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
      metadata: { failures: updated.failedLoginCount },
    });
    if (updated.failedLoginCount >= this.cfg.login.maxFailures) {
      const until = new Date(Date.now() + this.cfg.login.lockMinutes * MINUTE);
      await this.db.client.user.update({
        where: { id: user.id },
        data: { lockedUntil: until, failedLoginCount: 0 },
      });
      await this.audit.writeAuth({
        actorUserId: user.id,
        actorType: 'SYSTEM',
        category: 'SECURITY',
        action: 'ACCOUNT_LOCKED',
        outcome: 'SUCCESS',
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { minutes: this.cfg.login.lockMinutes },
      });
    }
  }

  private async clearFailures(userId: string, hash: string, plain: string): Promise<void> {
    const data: { failedLoginCount: number; lockedUntil: null; passwordHash?: string } = {
      failedLoginCount: 0,
      lockedUntil: null,
    };
    if (this.passwords.needsRehash(hash)) data.passwordHash = await this.passwords.hash(plain);
    await this.db.client.user.update({ where: { id: userId }, data });
  }
}
