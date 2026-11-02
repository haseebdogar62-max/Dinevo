import type { z } from 'zod';
import {
  auditPageSchema,
  authenticatedSchema,
  backupCodesResponseSchema,
  branchListSchema,
  branchSchema,
  createTenantResponseSchema,
  logoutAllResponseSchema,
  loginResponseSchema,
  meResponseSchema,
  mfaActivateResponseSchema,
  mfaEnrollResponseSchema,
  mfaEnrollmentRequiredSchema,
  mfaRequiredSchema,
  messageResponseSchema,
  permissionListSchema,
  platformOverviewSchema,
  platformTenantDetailSchema,
  platformTenantListSchema,
  platformTenantSchema,
  problemSchema,
  reauthResponseSchema,
  roleListSchema,
  rolePermissionsResultSchema,
  sessionListSchema,
  staffListSchema,
  staffMemberSchema,
  switchTenantResponseSchema,
  tenantCurrentSchema,
} from '@cafeos/validation';
import {
  PASSWORD,
  acceptInvite,
  bearer,
  createSuperAdmin,
  createTenant,
  createTestApp,
  emailFor,
  http,
  loginWithMfa,
  resetTotpReplay,
  stepUp,
  totp,
  type Session,
  type TenantFixture,
  type TestApp,
} from './helpers';

/**
 * Contract tests: the web client parses every API response with the schemas in @cafeos/validation.
 * Each check calls the REAL application and requires (a) the body to parse and (b) the parsed value to
 * equal the raw body, which proves the API returns no field that the schema does not document.
 */
function matches<S extends z.ZodType>(schema: S, body: unknown): void {
  const parsed = schema.parse(body);
  expect(parsed).toEqual(body);
}

describe('API response contract (what the web apps rely on)', () => {
  let t: TestApp;
  let sa: Session;
  let tenant: TenantFixture;

  beforeAll(async () => {
    t = await createTestApp();
    sa = await createSuperAdmin(t);
    tenant = await createTenant(t, sa, 'contract');
  });
  afterAll(async () => t.close());

  describe('authentication', () => {
    it('register returns a message', async () => {
      const res = await http(t)
        .post('/api/v1/auth/register')
        .send({
          email: emailFor('reg'),
          password: PASSWORD,
          displayName: 'New Customer',
          locale: 'ur',
        })
        .expect(202);
      matches(messageResponseSchema, res.body);
    });

    it('login: authenticated, MFA required and MFA enrolment required', async () => {
      const email = emailFor('cust');
      await http(t)
        .post('/api/v1/auth/register')
        .send({ email, password: PASSWORD, displayName: 'Customer' })
        .expect(202);
      const plain = await http(t)
        .post('/api/v1/auth/login')
        .send({ email, password: PASSWORD })
        .expect(200);
      matches(authenticatedSchema, plain.body);
      matches(loginResponseSchema, plain.body);

      await resetTotpReplay(tenant.owner.userId);
      const challenge = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: tenant.owner.email, password: PASSWORD })
        .expect(200);
      matches(mfaRequiredSchema, challenge.body);
      const verified = await http(t)
        .post('/api/v1/auth/mfa/verify')
        .send({ mfaToken: challenge.body.mfaToken, code: totp(tenant.owner.secret as string) })
        .expect(200);
      matches(authenticatedSchema, verified.body);

      const ownerEmail = emailFor('owner2');
      await stepUp(t, sa);
      await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(sa))
        .send({
          name: 'Enrol Cafe',
          slug: `enrol-${Date.now().toString(36)}`,
          ownerEmail,
          ownerName: 'Second Owner',
        })
        .expect(201);
      await acceptInvite(t, ownerEmail);
      const first = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: ownerEmail, password: PASSWORD })
        .expect(200);
      matches(mfaEnrollmentRequiredSchema, first.body);
      const enroll = await http(t)
        .post('/api/v1/auth/mfa/totp/enroll')
        .set('Authorization', `Bearer ${first.body.enrollToken}`)
        .expect(200);
      matches(mfaEnrollResponseSchema, enroll.body);
      const activated = await http(t)
        .post('/api/v1/auth/mfa/totp/activate')
        .set('Authorization', `Bearer ${first.body.enrollToken}`)
        .send({ code: totp(enroll.body.secret) })
        .expect(200);
      matches(mfaActivateResponseSchema, activated.body);
      expect(activated.body.session.status).toBe('AUTHENTICATED');
      expect(enroll.body.otpauthUrl).toMatch(/^otpauth:\/\/totp\//);
    });

    it('refresh, switch-tenant, reauth, backup codes, sessions and logout-all', async () => {
      const s = await loginWithMfa(t, tenant.owner);
      const refreshed = await http(t)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: s.refreshToken })
        .expect(200);
      matches(authenticatedSchema, refreshed.body);
      const live: Session = {
        ...s,
        accessToken: refreshed.body.accessToken,
        refreshToken: refreshed.body.refreshToken,
      };

      const sessions = await http(t).get('/api/v1/auth/sessions').set(bearer(live)).expect(200);
      matches(sessionListSchema, sessions.body);
      expect(sessions.body.some((x: { current: boolean }) => x.current)).toBe(true);

      const sw = await http(t)
        .post('/api/v1/auth/switch-tenant')
        .set(bearer(live))
        .send({ tenantId: tenant.id })
        .expect(200);
      matches(switchTenantResponseSchema, sw.body);

      await resetTotpReplay(live.userId);
      const re = await http(t)
        .post('/api/v1/auth/reauth')
        .set(bearer(live))
        .send({ password: PASSWORD, code: totp(live.secret as string, 1) })
        .expect(200);
      matches(reauthResponseSchema, re.body);
      const codes = await http(t)
        .post('/api/v1/auth/mfa/backup-codes/regenerate')
        .set(bearer(live))
        .expect(200);
      matches(backupCodesResponseSchema, codes.body);

      const out = await http(t).post('/api/v1/auth/logout-all').set(bearer(live)).expect(201);
      matches(logoutAllResponseSchema, out.body);
    });

    it('me and profile update', async () => {
      const s = await loginWithMfa(t, tenant.owner);
      const me = await http(t).get('/api/v1/me').set(bearer(s)).expect(200);
      matches(meResponseSchema, me.body);
      // The owner holds every tenant permission; a platform admin acting without a restaurant holds none here.
      expect(me.body.permissions).toEqual(
        expect.arrayContaining([
          'branches:manage',
          'staff:manage',
          'roles:manage',
          'tenant:update',
        ]),
      );
      const upd = await http(t)
        .patch('/api/v1/me')
        .set(bearer(s))
        .send({ locale: 'ur' })
        .expect(200);
      matches(meResponseSchema, upd.body);
    });
  });

  describe('restaurant (tenant plane)', () => {
    let owner: Session;
    beforeAll(async () => {
      owner = await loginWithMfa(t, tenant.owner);
    });

    it('tenant profile', async () => {
      const cur = await http(t).get('/api/v1/tenant').set(bearer(owner)).expect(200);
      matches(tenantCurrentSchema, cur.body);
      const upd = await http(t)
        .patch('/api/v1/tenant')
        .set(bearer(owner))
        .send({ contactPhone: '0300 1234567' })
        .expect(200);
      matches(tenantCurrentSchema, upd.body);
    });

    it('branches', async () => {
      const list = await http(t).get('/api/v1/branches').set(bearer(owner)).expect(200);
      matches(branchListSchema, list.body);
      const created = await http(t)
        .post('/api/v1/branches')
        .set(bearer(owner))
        .send({ name: 'Model Town', code: 'MT1' })
        .expect(201);
      matches(branchSchema, created.body);
      const one = await http(t)
        .get(`/api/v1/branches/${created.body.id}`)
        .set(bearer(owner))
        .expect(200);
      matches(branchSchema, one.body);
      const upd = await http(t)
        .patch(`/api/v1/branches/${created.body.id}`)
        .set(bearer(owner))
        .send({ phone: '042 111' })
        .expect(200);
      matches(branchSchema, upd.body);
    });

    it('staff and roles', async () => {
      await stepUp(t, owner);
      const created = await http(t)
        .post('/api/v1/staff')
        .set(bearer(owner))
        .send({ email: emailFor('s'), displayName: 'Cashier One', roleCodes: ['STAFF'] })
        .expect(201);
      matches(staffMemberSchema, created.body);
      const list = await http(t).get('/api/v1/staff').set(bearer(owner)).expect(200);
      matches(staffListSchema, list.body);
      const upd = await http(t)
        .patch(`/api/v1/staff/${created.body.id}`)
        .set(bearer(owner))
        .send({ status: 'SUSPENDED' })
        .expect(200);
      matches(staffMemberSchema, upd.body);

      const roles = await http(t).get('/api/v1/roles').set(bearer(owner)).expect(200);
      matches(roleListSchema, roles.body);
      const perms = await http(t).get('/api/v1/permissions').set(bearer(owner)).expect(200);
      matches(permissionListSchema, perms.body);
      const staffRole = roles.body.items.find((r: { code: string }) => r.code === 'STAFF');
      const set = await http(t)
        .put(`/api/v1/roles/${staffRole.id}/permissions`)
        .set(bearer(owner))
        .send({ permissions: staffRole.permissions })
        .expect(200);
      matches(rolePermissionsResultSchema, set.body);
    });

    it('audit log (tenant) with cursor pagination', async () => {
      const page = await http(t).get('/api/v1/audit-logs?limit=2').set(bearer(owner)).expect(200);
      matches(auditPageSchema, page.body);
      expect(page.body.items.length).toBe(2);
      expect(typeof page.body.nextCursor).toBe('string');
    });
  });

  describe('platform plane (Super Admin)', () => {
    let admin: Session;
    beforeAll(async () => {
      admin = await loginWithMfa(t, sa);
    });

    it('overview counts are real numbers that add up', async () => {
      const res = await http(t).get('/api/v1/platform/overview').set(bearer(admin)).expect(200);
      matches(platformOverviewSchema, res.body);
      const x = res.body.tenants;
      expect(x.total).toBe(x.pending + x.active + x.suspended + x.closed);
      expect(x.active).toBeGreaterThanOrEqual(1);
      expect(res.body.branches).toBeGreaterThanOrEqual(1);
    });

    it('tenant list, detail, create and status', async () => {
      const list = await http(t)
        .get('/api/v1/platform/tenants?limit=5')
        .set(bearer(admin))
        .expect(200);
      matches(platformTenantListSchema, list.body);
      const one = await http(t)
        .get(`/api/v1/platform/tenants/${tenant.id}`)
        .set(bearer(admin))
        .expect(200);
      matches(platformTenantDetailSchema, one.body);

      await stepUp(t, admin);
      const slug = `ctr-${Date.now().toString(36)}`;
      const created = await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send({ name: 'Contract Cafe', slug, ownerEmail: emailFor('o'), ownerName: 'Owner' })
        .expect(201);
      matches(createTenantResponseSchema, created.body);
      const st = await http(t)
        .patch(`/api/v1/platform/tenants/${created.body.id}/status`)
        .set(bearer(admin))
        .send({ status: 'SUSPENDED', reason: 'Contract test' })
        .expect(200);
      matches(platformTenantSchema, st.body);
    });

    it('platform audit log', async () => {
      const page = await http(t)
        .get('/api/v1/platform/audit-logs?limit=3')
        .set(bearer(admin))
        .expect(200);
      matches(auditPageSchema, page.body);
    });

    it('a restaurant owner cannot read the platform overview', async () => {
      const owner = await loginWithMfa(t, tenant.owner);
      await http(t).get('/api/v1/platform/overview').set(bearer(owner)).expect(403);
    });
  });

  describe('errors are RFC 9457 problem details', () => {
    it.each([
      ['validation', () => http(t).post('/api/v1/auth/login').send({ email: 'x' }), 400],
      ['unauthenticated', () => http(t).get('/api/v1/me'), 401],
      [
        'not found',
        async () => {
          const owner = await loginWithMfa(t, tenant.owner);
          return http(t)
            .get('/api/v1/branches/00000000-0000-4000-8000-000000000000')
            .set(bearer(owner));
        },
        404,
      ],
    ] as const)('%s', async (_name, call, status) => {
      const res = await call();
      expect(res.status).toBe(status);
      expect(res.headers['content-type']).toContain('application/problem+json');
      const problem = problemSchema.parse(res.body);
      expect(problem.status).toBe(status);
      if (status === 400) expect(problem.errors?.length).toBeGreaterThan(0);
    });
  });
});
