import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomBytes } from 'node:crypto';
import * as OTPAuth from 'otpauth';
import { Client } from 'pg';
import request from 'supertest';
import { createApp } from '../src/app.factory';
import { LogMailer, Mailer } from '../src/common';
import { PlatformTenantsService } from '../src/modules/tenants';

export const PASSWORD = 'Correct-Horse-Battery-9';
export const NEW_PASSWORD = 'Another-Strong-Passphrase-7';

export interface TestApp {
  app: NestExpressApplication;
  mailer: LogMailer;
  close(): Promise<void>;
}

/** Boots the real application (same factory as production). Rate limiting is off unless a test turns it on. */
export async function createTestApp(overrides: Record<string, string> = {}): Promise<TestApp> {
  const { app } = await createApp({ ...process.env, RATE_LIMIT_ENABLED: 'false', ...overrides });
  await app.init();
  return { app, mailer: app.get(Mailer) as LogMailer, close: () => app.close() };
}

export const http = (t: TestApp) => request(t.app.getHttpServer());

export const uniq = (prefix: string): string => `${prefix}-${randomBytes(4).toString('hex')}`;
export const emailFor = (prefix: string): string => `${uniq(prefix)}@test.cafeos.dev`;

/** Direct SQL as the database superuser (test fixtures and assertions only). */
export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const c = new Client({ connectionString: process.env.TEST_DB_SUPERUSER_URL });
  await c.connect();
  try {
    return (await c.query(text, params)).rows as T[];
  } finally {
    await c.end();
  }
}

export function totp(secretBase32: string, stepOffset = 0): string {
  return new OTPAuth.TOTP({
    secret: OTPAuth.Secret.fromBase32(secretBase32),
    digits: 6,
    period: 30,
    algorithm: 'SHA1',
  }).generate({
    timestamp: Date.now() + stepOffset * 30_000,
  });
}

/** Lets a test use a fresh TOTP code twice in the same 30 second step (replay protection is tested explicitly elsewhere). */
export async function resetTotpReplay(userId: string): Promise<void> {
  await sql('update mfa_factors set last_used_step = null where user_id = $1', [userId]);
}

export interface Session {
  email: string;
  password: string;
  userId: string;
  accessToken: string;
  refreshToken: string;
  secret?: string;
  backupCodes?: string[];
  tenantId: string | null;
}

export const bearer = (s: { accessToken: string }) => ({
  Authorization: `Bearer ${s.accessToken}`,
});

/** Accept an invitation: set a password with the single-use token from the (captured) email. */
export async function acceptInvite(t: TestApp, email: string, password = PASSWORD): Promise<void> {
  const mail = t.mailer.latest(email, 'invite');
  if (!mail) throw new Error(`no invite mail for ${email}`);
  await http(t)
    .post('/api/v1/auth/password/reset')
    .send({ token: mail.data.token, newPassword: password })
    .expect(204);
}

/** First login of an account where MFA is mandatory: enrol an authenticator and finish the login. */
export async function loginWithEnrollment(
  t: TestApp,
  email: string,
  password = PASSWORD,
): Promise<Session> {
  const login = await http(t).post('/api/v1/auth/login').send({ email, password }).expect(200);
  expect(login.body.status).toBe('MFA_ENROLLMENT_REQUIRED');
  const enrollToken = login.body.enrollToken as string;
  const enroll = await http(t)
    .post('/api/v1/auth/mfa/totp/enroll')
    .set('Authorization', `Bearer ${enrollToken}`)
    .expect(200);
  const secret = enroll.body.secret as string;
  const activated = await http(t)
    .post('/api/v1/auth/mfa/totp/activate')
    .set('Authorization', `Bearer ${enrollToken}`)
    .send({ code: totp(secret) })
    .expect(200);
  const s = activated.body.session;
  return {
    email,
    password,
    userId: s.user.id,
    accessToken: s.accessToken,
    refreshToken: s.refreshToken,
    secret,
    backupCodes: activated.body.backupCodes,
    tenantId: s.activeTenantId,
  };
}

/** Normal login for accounts without MFA. */
export async function login(
  t: TestApp,
  email: string,
  password = PASSWORD,
  extra: Record<string, unknown> = {},
): Promise<Session> {
  const res = await http(t)
    .post('/api/v1/auth/login')
    .send({ email, password, ...extra })
    .expect(200);
  expect(res.body.status).toBe('AUTHENTICATED');
  return {
    email,
    password,
    userId: res.body.user.id,
    accessToken: res.body.accessToken,
    refreshToken: res.body.refreshToken,
    tenantId: res.body.activeTenantId,
  };
}

/** Login for an account that already has MFA. */
export async function loginWithMfa(
  t: TestApp,
  s: Session,
  extra: Record<string, unknown> = {},
): Promise<Session> {
  await resetTotpReplay(s.userId);
  const first = await http(t)
    .post('/api/v1/auth/login')
    .send({ email: s.email, password: s.password })
    .expect(200);
  expect(first.body.status).toBe('MFA_REQUIRED');
  const res = await http(t)
    .post('/api/v1/auth/mfa/verify')
    .send({ mfaToken: first.body.mfaToken, code: totp(s.secret as string), ...extra })
    .expect(200);
  return {
    ...s,
    accessToken: res.body.accessToken,
    refreshToken: res.body.refreshToken,
    tenantId: res.body.activeTenantId,
  };
}

/** Step-up: confirm the password (and a TOTP code when MFA is on). */
export async function stepUp(t: TestApp, s: Session): Promise<void> {
  const body: Record<string, string> = { password: s.password };
  if (s.secret) {
    await resetTotpReplay(s.userId);
    body.code = totp(s.secret);
  }
  await http(t).post('/api/v1/auth/reauth').set(bearer(s)).send(body).expect(200);
}

export async function createSuperAdmin(t: TestApp): Promise<Session> {
  const email = emailFor('sa');
  const { inviteToken } = await t.app
    .get(PlatformTenantsService)
    .createPlatformStaff(email, 'Platform Admin', 'SUPER_ADMIN', null);
  if (!inviteToken) throw new Error('expected an invite token');
  await http(t)
    .post('/api/v1/auth/password/reset')
    .send({ token: inviteToken, newPassword: PASSWORD })
    .expect(204);
  return loginWithEnrollment(t, email);
}

export interface TenantFixture {
  id: string;
  slug: string;
  name: string;
  owner: Session;
}

/** Super Admin provisions a restaurant; the owner accepts the invite, enrols MFA and signs in. */
export async function createTenant(
  t: TestApp,
  superAdmin: Session,
  prefix = 'cafe',
): Promise<TenantFixture> {
  await stepUp(t, superAdmin);
  const slug = uniq(prefix);
  const ownerEmail = emailFor('owner');
  const res = await http(t)
    .post('/api/v1/platform/tenants')
    .set(bearer(superAdmin))
    .send({ name: `Cafe ${slug}`, slug, ownerEmail, ownerName: 'Test Owner' })
    .expect(201);
  await acceptInvite(t, ownerEmail);
  const owner = await loginWithEnrollment(t, ownerEmail);
  return { id: res.body.id as string, slug, name: res.body.name as string, owner };
}

/** Owner adds a staff member (step-up first). The member accepts the invite and signs in. */
export async function addStaff(
  t: TestApp,
  owner: Session,
  opts: { roleCodes?: string[]; allBranches?: boolean; branchIds?: string[]; prefix?: string } = {},
): Promise<{ session: Session; membershipId: string }> {
  await stepUp(t, owner);
  const email = emailFor(opts.prefix ?? 'staff');
  const res = await http(t)
    .post('/api/v1/staff')
    .set(bearer(owner))
    .send({
      email,
      displayName: 'Staff Member',
      roleCodes: opts.roleCodes ?? ['STAFF'],
      allBranches: opts.allBranches ?? true,
      branchIds: opts.branchIds ?? [],
    })
    .expect(201);
  await acceptInvite(t, email);
  const session = await login(t, email);
  return { session, membershipId: res.body.id as string };
}
