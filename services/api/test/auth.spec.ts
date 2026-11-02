import { SignJWT } from 'jose';
import {
  acceptInvite,
  addStaff,
  bearer,
  createSuperAdmin,
  createTenant,
  createTestApp,
  emailFor,
  http,
  login,
  NEW_PASSWORD,
  PASSWORD,
  resetTotpReplay,
  type Session,
  sql,
  stepUp,
  type TenantFixture,
  type TestApp,
  totp,
} from './helpers';

const auditActions = async (userId: string): Promise<string[]> =>
  (
    await sql<{ action: string }>(
      'select action from audit_logs where actor_user_id = $1 order by created_at',
      [userId],
    )
  ).map((r) => r.action);

describe('authentication', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  async function registered(prefix = 'cust'): Promise<Session> {
    const email = emailFor(prefix);
    await http(t)
      .post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, displayName: 'Customer One' })
      .expect(202);
    return login(t, email);
  }

  it('registration answers the same for new and existing emails (no account enumeration)', async () => {
    const email = emailFor('reg');
    const first = await http(t)
      .post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, displayName: 'Reg User' })
      .expect(202);
    const second = await http(t)
      .post('/api/v1/auth/register')
      .send({ email, password: NEW_PASSWORD, displayName: 'Reg User' })
      .expect(202);
    expect(second.body).toEqual(first.body);
    expect(t.mailer.latest(email, 'already_registered')).toBeDefined();
    await login(t, email); // the original password still works, the second registration changed nothing
  });

  it('refuses weak passwords on registration', async () => {
    const res = await http(t)
      .post('/api/v1/auth/register')
      .send({ email: emailFor('weak'), password: 'password1234', displayName: 'Weak' })
      .expect(400);
    expect(res.body.code).toBe('weak_password');
    expect(res.body.problems).toContain('too_common');
  });

  it('login failures look identical for unknown user and wrong password (generic message)', async () => {
    const s = await registered('gen');
    const wrong = await http(t)
      .post('/api/v1/auth/login')
      .send({ email: s.email, password: 'Wrong-Password-123' })
      .expect(401);
    const unknown = await http(t)
      .post('/api/v1/auth/login')
      .send({ email: emailFor('nobody'), password: 'Wrong-Password-123' })
      .expect(401);
    expect(wrong.body.code).toBe('invalid_credentials');
    expect({ ...unknown.body, requestId: '', instance: '' }).toEqual({
      ...wrong.body,
      requestId: '',
      instance: '',
    });
    expect(wrong.type).toBe('application/problem+json');
  });

  it('issues short-lived access tokens (10 minutes) signed with EdDSA', async () => {
    const email = emailFor('ttl');
    await http(t)
      .post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, displayName: 'Ttl' })
      .expect(202);
    const res = await http(t)
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    expect(res.body.expiresIn).toBe(600);
    const [header, payload] = (res.body.accessToken as string)
      .split('.')
      .slice(0, 2)
      .map((p) => JSON.parse(Buffer.from(p, 'base64url').toString()));
    expect(header.alg).toBe('EdDSA');
    expect(payload.exp - payload.iat).toBe(600);
    expect(payload.sub).toBe(res.body.user.id);
  });

  it('rejects forged, tampered and alg=none tokens', async () => {
    const s = await registered('forge');
    const [h, p, sig] = s.accessToken.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(p as string, 'base64url').toString()),
        sub: '00000000-0000-4000-8000-000000000000',
      }),
    ).toString('base64url');
    await http(t)
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${h}.${tamperedPayload}.${sig}`)
      .expect(401);
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${p}.`;
    await http(t).get('/api/v1/me').set('Authorization', `Bearer ${none}`).expect(401);
    const hmac = await new SignJWT({ tt: 'access', sid: '00000000-0000-4000-8000-000000000000' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('x')
      .sign(new TextEncoder().encode('secret-secret-secret-secret-secret'));
    await http(t).get('/api/v1/me').set('Authorization', `Bearer ${hmac}`).expect(401);
    await http(t).get('/api/v1/me').expect(401);
    await http(t).get('/api/v1/me').set('Authorization', 'Bearer not.a.jwt').expect(401);
  });

  describe('refresh token rotation', () => {
    it('rotates on every use and the old token stops working', async () => {
      const s = await registered('rot');
      const r1 = await http(t)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: s.refreshToken })
        .expect(200);
      expect(r1.body.refreshToken).not.toBe(s.refreshToken);
      expect(r1.body.accessToken).toBeDefined();
      const r2 = await http(t)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: r1.body.refreshToken })
        .expect(200);
      expect(r2.body.refreshToken).not.toBe(r1.body.refreshToken);
      await http(t)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${r2.body.accessToken}`)
        .expect(200);
    });

    it('reuse of an already-used refresh token revokes the whole session and is audited', async () => {
      const s = await registered('reuse');
      const r1 = await http(t)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: s.refreshToken })
        .expect(200);
      // An attacker (or a buggy client) replays the OLD token:
      const replay = await http(t)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: s.refreshToken })
        .expect(401);
      expect(replay.body.code).toBe('invalid_refresh_token');
      // The legitimate NEW token and the access token are dead too:
      await http(t)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: r1.body.refreshToken })
        .expect(401);
      await http(t)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${r1.body.accessToken}`)
        .expect(401);
      expect(await auditActions(s.userId)).toContain('REFRESH_TOKEN_REUSE');
    });

    it('two parallel refreshes with the same token: only one wins', async () => {
      const s = await registered('race');
      const [a, b] = await Promise.all([
        http(t).post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }),
        http(t).post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 401]);
    });

    it('refresh tokens are stored only as SHA-256 hashes', async () => {
      const s = await registered('hash');
      const rows = await sql<{ token_hash: string }>(
        'select token_hash from refresh_tokens where user_id = $1',
        [s.userId],
      );
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) {
        expect(r.token_hash).toMatch(/^[0-9a-f]{64}$/);
        expect(r.token_hash).not.toBe(s.refreshToken);
      }
    });

    it('an expired refresh token is refused', async () => {
      const s = await registered('exp');
      await sql(
        "update refresh_tokens set expires_at = now() - interval '1 minute' where user_id = $1",
        [s.userId],
      );
      await http(t).post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401);
    });
  });

  describe('sessions and revocation', () => {
    it('logout revokes the session immediately (access and refresh tokens die)', async () => {
      const s = await registered('out');
      await http(t).get('/api/v1/me').set(bearer(s)).expect(200);
      await http(t).post('/api/v1/auth/logout').set(bearer(s)).expect(204);
      await http(t).get('/api/v1/me').set(bearer(s)).expect(401);
      await http(t).post('/api/v1/auth/refresh').send({ refreshToken: s.refreshToken }).expect(401);
      expect(await auditActions(s.userId)).toContain('LOGOUT');
    });

    it("lists devices/sessions and revokes another session; cannot touch another user's session", async () => {
      const s1 = await registered('sess');
      const s2 = await login(t, s1.email); // second device
      const list = await http(t).get('/api/v1/auth/sessions').set(bearer(s1)).expect(200);
      expect(list.body.length).toBe(2);
      expect(list.body.filter((x: { current: boolean }) => x.current).length).toBe(1);
      const other = list.body.find((x: { current: boolean }) => !x.current);
      await http(t).delete(`/api/v1/auth/sessions/${other.id}`).set(bearer(s1)).expect(204);
      await http(t).get('/api/v1/me').set(bearer(s2)).expect(401);
      const stranger = await registered('stranger');
      await http(t)
        .delete(`/api/v1/auth/sessions/${list.body[0].id}`)
        .set(bearer(stranger))
        .expect(404);
    });

    it('logout-all revokes every session of the user', async () => {
      const s1 = await registered('all');
      const s2 = await login(t, s1.email);
      await http(t).post('/api/v1/auth/logout-all').set(bearer(s1)).expect(201);
      await http(t).get('/api/v1/me').set(bearer(s1)).expect(401);
      await http(t).get('/api/v1/me').set(bearer(s2)).expect(401);
    });
  });

  describe('lockout', () => {
    let tLock: TestApp;
    beforeAll(async () => {
      tLock = await createTestApp({ LOGIN_MAX_FAILURES: '3', LOGIN_LOCK_MINUTES: '15' });
    });
    afterAll(async () => {
      await tLock.close();
    });

    it('locks the account temporarily after repeated failures, with the same generic error', async () => {
      const email = emailFor('lock');
      await http(tLock)
        .post('/api/v1/auth/register')
        .send({ email, password: PASSWORD, displayName: 'Lock Me' })
        .expect(202);
      for (let i = 0; i < 3; i++)
        await http(tLock)
          .post('/api/v1/auth/login')
          .send({ email, password: 'Wrong-Password-1' })
          .expect(401);
      // The CORRECT password is now refused too, and the answer is indistinguishable from a wrong password:
      const locked = await http(tLock)
        .post('/api/v1/auth/login')
        .send({ email, password: PASSWORD })
        .expect(401);
      expect(locked.body.code).toBe('invalid_credentials');
      const [u] = await sql<{ id: string; locked_until: Date | null }>(
        'select id, locked_until from users where email = $1',
        [email],
      );
      expect(u?.locked_until).not.toBeNull();
      expect(await auditActions(u?.id as string)).toContain('ACCOUNT_LOCKED');
      await sql('update users set locked_until = null where email = $1', [email]);
      await login(tLock, email);
    });
  });

  describe('password reset', () => {
    it('forgot-password answers identically for known and unknown emails', async () => {
      const s = await registered('forgot');
      const known = await http(t)
        .post('/api/v1/auth/password/forgot')
        .send({ email: s.email })
        .expect(202);
      const unknown = await http(t)
        .post('/api/v1/auth/password/forgot')
        .send({ email: emailFor('ghost') })
        .expect(202);
      expect(unknown.body).toEqual(known.body);
      expect(t.mailer.latest(s.email, 'password_reset')).toBeDefined();
    });

    it('the reset token works exactly once, is stored hashed, and revokes all sessions', async () => {
      const s = await registered('reset');
      await http(t).post('/api/v1/auth/password/forgot').send({ email: s.email }).expect(202);
      const token = t.mailer.latest(s.email, 'password_reset')?.data.token as string;
      const [row] = await sql<{ token_hash: string }>(
        'select token_hash from password_resets where user_id = $1 and used_at is null',
        [s.userId],
      );
      expect(row?.token_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(row?.token_hash).not.toBe(token);

      await http(t)
        .post('/api/v1/auth/password/reset')
        .send({ token, newPassword: NEW_PASSWORD })
        .expect(204);
      await http(t)
        .post('/api/v1/auth/password/reset')
        .send({ token, newPassword: 'Third-Strong-Passphrase-3' })
        .expect(401); // single use
      await http(t).get('/api/v1/me').set(bearer(s)).expect(401); // old session revoked
      await http(t)
        .post('/api/v1/auth/login')
        .send({ email: s.email, password: PASSWORD })
        .expect(401); // old password dead
      await login(t, s.email, NEW_PASSWORD);
    });

    it('expired tokens and weak new passwords are refused (a weak attempt does not burn the token)', async () => {
      const s = await registered('rexp');
      await http(t).post('/api/v1/auth/password/forgot').send({ email: s.email }).expect(202);
      const token = t.mailer.latest(s.email, 'password_reset')?.data.token as string;
      const weak = await http(t)
        .post('/api/v1/auth/password/reset')
        .send({ token, newPassword: 'password1234' })
        .expect(400);
      expect(weak.body.code).toBe('weak_password');
      await sql(
        "update password_resets set expires_at = now() - interval '1 minute' where user_id = $1",
        [s.userId],
      );
      await http(t)
        .post('/api/v1/auth/password/reset')
        .send({ token, newPassword: NEW_PASSWORD })
        .expect(401);
    });

    it('a new reset request invalidates the previous token', async () => {
      const s = await registered('rtwo');
      await http(t).post('/api/v1/auth/password/forgot').send({ email: s.email }).expect(202);
      const first = t.mailer.latest(s.email, 'password_reset')?.data.token as string;
      await http(t).post('/api/v1/auth/password/forgot').send({ email: s.email }).expect(202);
      await http(t)
        .post('/api/v1/auth/password/reset')
        .send({ token: first, newPassword: NEW_PASSWORD })
        .expect(401);
    });

    it('changing the password needs the current one and signs out other devices only', async () => {
      const s1 = await registered('chg');
      const s2 = await login(t, s1.email);
      await http(t)
        .post('/api/v1/auth/password/change')
        .set(bearer(s1))
        .send({ currentPassword: 'wrong-wrong-wrong', newPassword: NEW_PASSWORD })
        .expect(401);
      await http(t)
        .post('/api/v1/auth/password/change')
        .set(bearer(s1))
        .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
        .expect(204);
      await http(t).get('/api/v1/me').set(bearer(s1)).expect(200); // current session stays
      await http(t).get('/api/v1/me').set(bearer(s2)).expect(401); // other device signed out
    });
  });

  describe('MFA and step-up', () => {
    let admin: Session;
    let tenant: TenantFixture;
    beforeAll(async () => {
      admin = await createSuperAdmin(t);
      tenant = await createTenant(t, admin, 'mfa');
    });

    it('is mandatory for Super Admin and Owners: first login only allows enrolment, never API access', async () => {
      const email = tenant.owner.email;
      await http(t).post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200); // MFA_REQUIRED now (already enrolled)
      const fresh = emailFor('owner2');
      await stepUp(t, admin);
      await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send({
          name: 'Second Cafe',
          slug: `second-${fresh.slice(7, 15)}`,
          ownerEmail: fresh,
          ownerName: 'Owner Two',
        })
        .expect(201);
      await acceptInvite(t, fresh);
      const res = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: fresh, password: PASSWORD })
        .expect(200);
      expect(res.body.status).toBe('MFA_ENROLLMENT_REQUIRED');
      expect(res.body.accessToken).toBeUndefined();
      // The enrolment token is single purpose: it cannot be used as an access token.
      await http(t)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${res.body.enrollToken}`)
        .expect(401);
      await http(t)
        .get('/api/v1/staff')
        .set('Authorization', `Bearer ${res.body.enrollToken}`)
        .expect(401);
    });

    it('login with MFA: wrong code refused, correct code accepted, same code cannot be replayed', async () => {
      const o = tenant.owner;
      await resetTotpReplay(o.userId);
      const first = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: o.email, password: o.password })
        .expect(200);
      expect(first.body.status).toBe('MFA_REQUIRED');
      const bad = await http(t)
        .post('/api/v1/auth/mfa/verify')
        .send({ mfaToken: first.body.mfaToken, code: '000000' })
        .expect(401);
      expect(bad.body.code).toBe('mfa_invalid_code');
      const code = totp(o.secret as string);
      await http(t)
        .post('/api/v1/auth/mfa/verify')
        .send({ mfaToken: first.body.mfaToken, code })
        .expect(200);
      // Replay of the very same code (new login, same 30 second step):
      const second = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: o.email, password: o.password })
        .expect(200);
      await http(t)
        .post('/api/v1/auth/mfa/verify')
        .send({ mfaToken: second.body.mfaToken, code })
        .expect(401);
    });

    it('the MFA challenge token cannot be used as an access token', async () => {
      const o = tenant.owner;
      const first = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: o.email, password: o.password })
        .expect(200);
      await http(t)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${first.body.mfaToken}`)
        .expect(401);
    });

    it('backup codes work exactly once and regenerating replaces them', async () => {
      const o = tenant.owner;
      const code = (o.backupCodes as string[])[0] as string;
      const first = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: o.email, password: o.password })
        .expect(200);
      await http(t)
        .post('/api/v1/auth/mfa/verify')
        .send({ mfaToken: first.body.mfaToken, backupCode: code })
        .expect(200);
      const again = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: o.email, password: o.password })
        .expect(200);
      await http(t)
        .post('/api/v1/auth/mfa/verify')
        .send({ mfaToken: again.body.mfaToken, backupCode: code })
        .expect(401);

      const third = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: o.email, password: o.password })
        .expect(200);
      const session = await http(t)
        .post('/api/v1/auth/mfa/verify')
        .send({ mfaToken: third.body.mfaToken, backupCode: (o.backupCodes as string[])[1] })
        .expect(200);
      const s = { ...o, accessToken: session.body.accessToken as string };
      await http(t).post('/api/v1/auth/mfa/backup-codes/regenerate').set(bearer(s)).expect(403); // needs step-up
      await stepUp(t, s);
      const regen = await http(t)
        .post('/api/v1/auth/mfa/backup-codes/regenerate')
        .set(bearer(s))
        .expect(200);
      expect(regen.body.backupCodes).toHaveLength(10);
      const old = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: o.email, password: o.password })
        .expect(200);
      await http(t)
        .post('/api/v1/auth/mfa/verify')
        .send({ mfaToken: old.body.mfaToken, backupCode: (o.backupCodes as string[])[2] })
        .expect(401); // replaced codes are dead
    });

    it('TOTP secrets are encrypted at rest and backup codes are stored only as hashes', async () => {
      const o = tenant.owner;
      const [f] = await sql<{ secret_ciphertext: string }>(
        'select secret_ciphertext from mfa_factors where user_id = $1 and revoked_at is null',
        [o.userId],
      );
      expect(f?.secret_ciphertext.startsWith('v1.')).toBe(true);
      expect(f?.secret_ciphertext).not.toContain(o.secret as string);
      const codes = await sql<{ code_hash: string }>(
        'select code_hash from backup_codes where user_id = $1',
        [o.userId],
      );
      for (const c of codes) expect(c.code_hash).toMatch(/^[0-9a-f]{64}$/);
    });

    it('MFA cannot be disabled for Owners or Super Admin, but an ordinary user may enrol and disable it', async () => {
      await stepUp(t, tenant.owner);
      await http(t).post('/api/v1/auth/mfa/totp/disable').set(bearer(tenant.owner)).expect(403);
      await stepUp(t, admin);
      await http(t).post('/api/v1/auth/mfa/totp/disable').set(bearer(admin)).expect(403);

      const { session } = await addStaff(t, tenant.owner, { prefix: 'optmfa' });
      const enroll = await http(t)
        .post('/api/v1/auth/mfa/totp/enroll')
        .set(bearer(session))
        .expect(200);
      expect(enroll.body.otpauthUrl).toMatch(/^otpauth:\/\/totp\//);
      const act = await http(t)
        .post('/api/v1/auth/mfa/totp/activate')
        .set(bearer(session))
        .send({ code: totp(enroll.body.secret) })
        .expect(200);
      expect(act.body.backupCodes).toHaveLength(10);
      await http(t).post('/api/v1/auth/mfa/totp/disable').set(bearer(session)).expect(403); // needs step-up first
      await resetTotpReplay(session.userId);
      await http(t)
        .post('/api/v1/auth/reauth')
        .set(bearer(session))
        .send({ password: PASSWORD, code: totp(enroll.body.secret, 1) })
        .expect(200);
      await http(t).post('/api/v1/auth/mfa/totp/disable').set(bearer(session)).expect(204);
      await login(t, session.email); // plain password login again
    });

    it('step-up: sensitive actions need a fresh re-authentication that expires after 5 minutes', async () => {
      const o = tenant.owner;
      const body = {
        email: emailFor('su'),
        displayName: 'Step Up',
        roleCodes: ['STAFF'],
        allBranches: true,
        branchIds: [],
      };
      await sql('update sessions set reauthenticated_at = null where user_id = $1', [o.userId]);
      const denied = await http(t).post('/api/v1/staff').set(bearer(o)).send(body).expect(403);
      expect(denied.body.code).toBe('step_up_required');
      await stepUp(t, o);
      await http(t).post('/api/v1/staff').set(bearer(o)).send(body).expect(201);
      await sql(
        "update sessions set reauthenticated_at = now() - interval '6 minutes' where user_id = $1",
        [o.userId],
      );
      const expired = await http(t)
        .post('/api/v1/staff')
        .set(bearer(o))
        .send({ ...body, email: emailFor('su2') })
        .expect(403);
      expect(expired.body.code).toBe('step_up_required');
    });

    it('re-authentication with a wrong password is refused and counted as a failed attempt', async () => {
      const o = tenant.owner;
      await http(t)
        .post('/api/v1/auth/reauth')
        .set(bearer(o))
        .send({ password: 'definitely-wrong-1', code: '123456' })
        .expect(401);
      const [u] = await sql<{ failed_login_count: number }>(
        'select failed_login_count from users where id = $1',
        [o.userId],
      );
      expect(u?.failed_login_count).toBeGreaterThan(0);
    });

    it('records a suspicious-login audit event and email for a new device', async () => {
      const email = emailFor('dev');
      await http(t)
        .post('/api/v1/auth/register')
        .send({ email, password: PASSWORD, displayName: 'Device User' })
        .expect(202);
      const first = await http(t)
        .post('/api/v1/auth/login')
        .set('User-Agent', 'Phone-A/1.0')
        .send({ email, password: PASSWORD, deviceLabel: 'Phone A' })
        .expect(200);
      expect(await auditActions(first.body.user.id)).not.toContain('LOGIN_SUSPICIOUS'); // first ever device is normal
      await http(t)
        .post('/api/v1/auth/login')
        .set('User-Agent', 'Phone-A/1.0')
        .send({ email, password: PASSWORD, deviceLabel: 'Phone A' })
        .expect(200);
      expect(await auditActions(first.body.user.id)).not.toContain('LOGIN_SUSPICIOUS'); // same device again
      await http(t)
        .post('/api/v1/auth/login')
        .set('User-Agent', 'Laptop-B/2.0')
        .send({ email, password: PASSWORD, deviceLabel: 'Laptop B' })
        .expect(200);
      expect(await auditActions(first.body.user.id)).toContain('LOGIN_SUSPICIOUS');
      expect(t.mailer.latest(email, 'suspicious_login')).toBeDefined();
    });
  });
});
