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
  loginWithEnrollment,
  loginWithMfa,
  PASSWORD,
  type Session,
  sql,
  stepUp,
  type TenantFixture,
  type TestApp,
} from './helpers';

const ids = async (t: TestApp, s: Session) => {
  const [branches, staff, roles] = await Promise.all([
    http(t).get('/api/v1/branches').set(bearer(s)).expect(200),
    http(t).get('/api/v1/staff').set(bearer(s)).expect(200),
    http(t).get('/api/v1/roles').set(bearer(s)).expect(200),
  ]);
  return {
    branchId: branches.body.items[0].id as string,
    membershipId: staff.body.items[0].id as string,
    roleId: roles.body.items.find((r: { code: string }) => r.code === 'STAFF').id as string,
    roles: roles.body.items as Array<{ id: string; code: string; permissions: string[] }>,
  };
};

const denials = async (userId: string): Promise<number> =>
  Number(
    (
      await sql<{ n: string }>(
        "select count(*) as n from audit_logs where actor_user_id = $1 and action = 'ACCESS_DENIED' and outcome = 'DENIED'",
        [userId],
      )
    )[0]?.n,
  );

describe('tenancy, platform separation and cross-tenant isolation', () => {
  let t: TestApp;
  let admin: Session;
  let A: TenantFixture;
  let B: TenantFixture;

  beforeAll(async () => {
    t = await createTestApp();
    admin = await createSuperAdmin(t);
    A = await createTenant(t, admin, 'alpha');
    B = await createTenant(t, admin, 'beta');
  });
  afterAll(async () => {
    await t.close();
  });

  describe('platform (Super Admin) plane', () => {
    it('provisions a restaurant with default branch, three default roles and an owner membership', async () => {
      const idsA = await ids(t, A.owner);
      expect(idsA.roles.map((r) => r.code).sort()).toEqual(['MANAGER', 'OWNER', 'STAFF']);
      const owner = idsA.roles.find((r) => r.code === 'OWNER');
      expect(owner?.permissions).toContain('staff:manage');
      const staffRole = idsA.roles.find((r) => r.code === 'STAFF');
      expect(staffRole?.permissions.sort()).toEqual(['branches:read', 'tenant:read']);
      const branches = await http(t).get('/api/v1/branches').set(bearer(A.owner)).expect(200);
      expect(branches.body.items).toHaveLength(1);
      expect(branches.body.items[0].code).toBe('MAIN');
      expect(branches.body.items[0].isDefault).toBe(true);
    });

    it('is closed to restaurant users, customers and anonymous callers', async () => {
      await http(t).get('/api/v1/platform/tenants').expect(401);
      await http(t).get('/api/v1/platform/tenants').set(bearer(A.owner)).expect(403);
      await http(t).get('/api/v1/platform/audit-logs').set(bearer(A.owner)).expect(403);
      const customerEmail = emailFor('cust');
      await http(t)
        .post('/api/v1/auth/register')
        .send({ email: customerEmail, password: PASSWORD, displayName: 'Customer' })
        .expect(202);
      const customer = await login(t, customerEmail);
      await http(t).get('/api/v1/platform/tenants').set(bearer(customer)).expect(403);
      await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(customer))
        .send({ name: 'Hack Cafe', slug: 'hack-cafe', ownerEmail: customerEmail, ownerName: 'X' })
        .expect(403);
      expect(await denials(A.owner.userId)).toBeGreaterThan(0); // denied attempts are audited
    });

    it('creating or suspending a restaurant needs step-up, and creation validates the address', async () => {
      await sql('update sessions set reauthenticated_at = null where user_id = $1', [admin.userId]);
      const body = {
        name: 'Gamma Cafe',
        slug: 'gamma-cafe-1',
        ownerEmail: emailFor('own'),
        ownerName: 'Gamma Owner',
      };
      const denied = await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send(body)
        .expect(403);
      expect(denied.body.code).toBe('step_up_required');
      await stepUp(t, admin);
      await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send({ ...body, slug: 'admin' })
        .expect(400); // reserved
      await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send({ ...body, slug: 'Bad Slug' })
        .expect(400);
      await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send({ ...body, slug: A.slug, ownerEmail: emailFor('own2') })
        .expect(409);
      await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send({ ...body, extra: 'field' })
        .expect(400);
    });

    it('lists restaurants and writes the platform audit entry in the same transaction as the action', async () => {
      const list = await http(t)
        .get('/api/v1/platform/tenants?limit=100')
        .set(bearer(admin))
        .expect(200);
      const slugs = list.body.items.map((x: { slug: string }) => x.slug);
      expect(slugs).toEqual(expect.arrayContaining([A.slug, B.slug]));
      const audit = await http(t)
        .get('/api/v1/platform/audit-logs?category=PLATFORM&limit=200')
        .set(bearer(admin))
        .expect(200);
      const created = audit.body.items.find(
        (x: { action: string; tenantId: string }) =>
          x.action === 'TENANT_CREATED' && x.tenantId === A.id,
      );
      expect(created).toBeDefined();
      expect(created.actorUserId).toBe(admin.userId);
      expect(created.actorType).toBe('PLATFORM');
    });
  });

  describe('cross-tenant isolation through the API', () => {
    let b: Awaited<ReturnType<typeof ids>>;
    beforeAll(async () => {
      b = await ids(t, B.owner);
    });

    it("lists contain only the caller's own restaurant data", async () => {
      const staff = await http(t).get('/api/v1/staff').set(bearer(A.owner)).expect(200);
      expect(staff.body.items.map((m: { id: string }) => m.id)).not.toContain(b.membershipId);
      const branches = await http(t).get('/api/v1/branches').set(bearer(A.owner)).expect(200);
      expect(branches.body.items.map((x: { id: string }) => x.id)).not.toContain(b.branchId);
      const roles = await http(t).get('/api/v1/roles').set(bearer(A.owner)).expect(200);
      expect(roles.body.items.map((x: { id: string }) => x.id)).not.toContain(b.roleId);
      const tenant = await http(t).get('/api/v1/tenant').set(bearer(A.owner)).expect(200);
      expect(tenant.body.id).toBe(A.id);
      const audit = await http(t)
        .get('/api/v1/audit-logs?limit=200')
        .set(bearer(A.owner))
        .expect(200);
      expect(audit.body.items.length).toBeGreaterThan(0);
      expect(audit.body.items.every((e: { tenantId: string }) => e.tenantId === A.id)).toBe(true);
    });

    it("another restaurant's ids answer 404 for every read, update and delete (IDOR)", async () => {
      await stepUp(t, A.owner);
      const o = bearer(A.owner);
      await http(t).get(`/api/v1/branches/${b.branchId}`).set(o).expect(404);
      await http(t)
        .patch(`/api/v1/branches/${b.branchId}`)
        .set(o)
        .send({ name: 'Hijacked' })
        .expect(404);
      await http(t).delete(`/api/v1/branches/${b.branchId}`).set(o).expect(404);
      await http(t)
        .patch(`/api/v1/staff/${b.membershipId}`)
        .set(o)
        .send({ status: 'SUSPENDED' })
        .expect(404);
      await http(t).delete(`/api/v1/staff/${b.membershipId}`).set(o).expect(404);
      await http(t)
        .put(`/api/v1/roles/${b.roleId}/permissions`)
        .set(o)
        .send({ permissions: ['tenant:read'] })
        .expect(404);
      // ...and nothing changed on the other side:
      const still = await http(t)
        .get(`/api/v1/branches/${b.branchId}`)
        .set(bearer(B.owner))
        .expect(200);
      expect(still.body.name).toBe('Main Branch');
    });

    it('a tenant id supplied by the client is rejected or ignored, never trusted', async () => {
      const o = bearer(A.owner);
      await http(t)
        .patch('/api/v1/tenant')
        .set(o)
        .send({ tenantId: B.id, name: 'Renamed' })
        .expect(400); // strict schema
      await http(t).patch('/api/v1/tenant').set(o).send({ id: B.id, name: 'Renamed' }).expect(400);
      const viaHeader = await http(t)
        .get('/api/v1/tenant')
        .set(o)
        .set('X-Tenant-Id', B.id)
        .expect(200);
      expect(viaHeader.body.id).toBe(A.id);
      const viaQuery = await http(t).get(`/api/v1/tenant?tenantId=${B.id}`).set(o).expect(200);
      expect(viaQuery.body.id).toBe(A.id);
      await http(t).get(`/api/v1/audit-logs?tenantId=${B.id}`).set(o).expect(400); // strict query schema
      await http(t)
        .post('/api/v1/branches')
        .set(o)
        .send({ name: 'X', code: 'X1', tenantId: B.id })
        .expect(400);
      await http(t).post('/api/v1/auth/switch-tenant').set(o).send({ tenantId: B.id }).expect(403); // not a member of B
      await http(t)
        .post('/api/v1/auth/login')
        .send({ email: A.owner.email, password: PASSWORD, tenantId: B.id })
        .expect(200)
        .then(async (res) => {
          expect(res.body.status).toBe('MFA_REQUIRED'); // password ok; the tenant choice is validated after MFA:
        });
    });

    it('a person in two restaurants must choose one; tokens issued for the other context stop working', async () => {
      const email = emailFor('multi');
      const code = email.slice(6, 14);
      await stepUp(t, admin);
      const t1 = await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send({
          name: 'Multi One',
          slug: `multi-${code}-1`,
          ownerEmail: email,
          ownerName: 'Multi Owner',
        })
        .expect(201);
      expect(t1.body.ownerInvited).toBe(true);
      await acceptInvite(t, email);
      const first = await loginWithEnrollment(t, email);
      const t2 = await http(t)
        .post('/api/v1/platform/tenants')
        .set(bearer(admin))
        .send({
          name: 'Multi Two',
          slug: `multi-${code}-2`,
          ownerEmail: email,
          ownerName: 'Multi Owner',
        })
        .expect(201);
      expect(t2.body.ownerInvited).toBe(false); // existing active user: membership is active immediately

      const s = await loginWithMfa(t, first);
      expect(s.tenantId).toBeNull(); // two restaurants: the client must choose
      const none = await http(t).get('/api/v1/tenant').set(bearer(s)).expect(403);
      expect(none.body.code).toBe('tenant_context_required');

      const sw1 = await http(t)
        .post('/api/v1/auth/switch-tenant')
        .set(bearer(s))
        .send({ tenantId: t1.body.id })
        .expect(200);
      const tok1 = { accessToken: sw1.body.accessToken as string };
      expect((await http(t).get('/api/v1/tenant').set(bearer(tok1)).expect(200)).body.id).toBe(
        t1.body.id,
      );
      await http(t).get('/api/v1/tenant').set(bearer(s)).expect(401); // the pre-switch token no longer matches the session

      const sw2 = await http(t)
        .post('/api/v1/auth/switch-tenant')
        .set(bearer(tok1))
        .send({ tenantId: t2.body.id })
        .expect(200);
      expect(
        (
          await http(t)
            .get('/api/v1/tenant')
            .set(bearer({ accessToken: sw2.body.accessToken }))
            .expect(200)
        ).body.id,
      ).toBe(t2.body.id);
      await http(t).get('/api/v1/tenant').set(bearer(tok1)).expect(401); // restaurant 1 token is dead now
    }, 40000);
  });
});

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';
describe('roles, permissions, branch scope, suspension and audit', () => {
  let t: TestApp;
  let admin: Session;
  const call = (s: { accessToken: string }, method: Method, path: string, body?: object) => {
    const r = http(t)[method](path).set(bearer(s));
    return body ? r.send(body) : r;
  };

  beforeAll(async () => {
    t = await createTestApp();
    admin = await createSuperAdmin(t);
  });
  afterAll(async () => {
    await t.close();
  });

  const staffBody = (roleCodes: string[] = ['STAFF']) => ({
    email: emailFor('new'),
    displayName: 'New Person',
    roleCodes,
    allBranches: true,
    branchIds: [] as string[],
  });

  it('STAFF can only read; every other action is forbidden and each denial is audited', async () => {
    const C = await createTenant(t, admin, 'rbac1');
    const { session } = await addStaff(t, C.owner);
    await call(session, 'get', '/api/v1/branches').expect(200);
    await call(session, 'get', '/api/v1/tenant').expect(200);
    const forbidden: Array<[Method, string, object?]> = [
      ['get', '/api/v1/staff'],
      ['get', '/api/v1/roles'],
      ['get', '/api/v1/permissions'],
      ['get', '/api/v1/audit-logs'],
      ['post', '/api/v1/branches', { name: 'X', code: 'X1' }],
      ['patch', '/api/v1/tenant', { name: 'Hacked' }],
      ['post', '/api/v1/staff', staffBody()],
    ];
    for (const [m, p, b] of forbidden) await call(session, m, p, b).expect(403);
    expect(await denials(session.userId)).toBeGreaterThanOrEqual(forbidden.length);
  });

  it('MANAGER can add STAFF but cannot create Owners, touch Owners, change roles, or change their own membership', async () => {
    const C = await createTenant(t, admin, 'rbac2');
    const mgr = await addStaff(t, C.owner, { roleCodes: ['MANAGER'], prefix: 'mgr' });
    const ownerMember = (await call(C.owner, 'get', '/api/v1/staff').expect(200)).body.items.find(
      (m: { roles: string[] }) => m.roles.includes('OWNER'),
    );
    await stepUp(t, mgr.session);
    await call(mgr.session, 'post', '/api/v1/staff', staffBody(['STAFF'])).expect(201);
    await call(mgr.session, 'post', '/api/v1/staff', staffBody(['OWNER'])).expect(403); // cannot grant what they do not hold
    await call(mgr.session, 'patch', `/api/v1/staff/${ownerMember.id}`, {
      status: 'SUSPENDED',
    }).expect(403);
    await call(mgr.session, 'delete', `/api/v1/staff/${ownerMember.id}`).expect(403);
    await call(mgr.session, 'patch', `/api/v1/staff/${mgr.membershipId}`, {
      roleCodes: ['OWNER'],
    }).expect(403); // own membership
    const roles = (await call(C.owner, 'get', '/api/v1/roles').expect(200)).body.items;
    await call(mgr.session, 'put', `/api/v1/roles/${roles[0].id}/permissions`, {
      permissions: ['tenant:read'],
    }).expect(403);
  });

  it('the Owner changes roles with step-up; the change applies to the very next request', async () => {
    const C = await createTenant(t, admin, 'rbac3');
    const mgr = await addStaff(t, C.owner, { roleCodes: ['MANAGER'], prefix: 'mgr' });
    await call(mgr.session, 'get', '/api/v1/staff').expect(200);
    await sql('update sessions set reauthenticated_at = null where user_id = $1', [C.owner.userId]);
    const denied = await call(C.owner, 'patch', `/api/v1/staff/${mgr.membershipId}`, {
      roleCodes: ['STAFF'],
    }).expect(403);
    expect(denied.body.code).toBe('step_up_required');
    await stepUp(t, C.owner);
    const changed = await call(C.owner, 'patch', `/api/v1/staff/${mgr.membershipId}`, {
      roleCodes: ['STAFF'],
    }).expect(200);
    expect(changed.body.roles).toEqual(['STAFF']);
    await call(mgr.session, 'get', '/api/v1/staff').expect(403); // no new token needed: permissions are re-read from the database
    const audit = await call(C.owner, 'get', '/api/v1/audit-logs?category=STAFF&limit=50').expect(
      200,
    );
    expect(
      audit.body.items.some((e: { action: string }) => e.action === 'STAFF_ROLES_CHANGED'),
    ).toBe(true);
  });

  it('role permissions: Owner is immutable, nobody grants what they lack, step-up is required, unknown codes are refused', async () => {
    const C = await createTenant(t, admin, 'rbac4');
    const { session: staff } = await addStaff(t, C.owner);
    const roles = (await call(C.owner, 'get', '/api/v1/roles').expect(200)).body.items as Array<{
      id: string;
      code: string;
    }>;
    const roleOf = (code: string) => roles.find((r) => r.code === code)?.id as string;
    await call(staff, 'get', '/api/v1/staff').expect(403);

    await sql('update sessions set reauthenticated_at = null where user_id = $1', [C.owner.userId]);
    await call(C.owner, 'put', `/api/v1/roles/${roleOf('STAFF')}/permissions`, {
      permissions: ['tenant:read', 'staff:read'],
    }).expect(403); // no step-up
    await stepUp(t, C.owner);
    await call(C.owner, 'put', `/api/v1/roles/${roleOf('OWNER')}/permissions`, {
      permissions: ['tenant:read'],
    }).expect(409);
    await call(C.owner, 'put', `/api/v1/roles/${roleOf('STAFF')}/permissions`, {
      permissions: ['Bad Code!'],
    }).expect(400);
    await call(C.owner, 'put', `/api/v1/roles/${roleOf('STAFF')}/permissions`, {
      permissions: ['platform:tenants_manage'],
    }).expect(403); // owner does not hold it
    const ok = await call(C.owner, 'put', `/api/v1/roles/${roleOf('STAFF')}/permissions`, {
      permissions: ['tenant:read', 'branches:read', 'staff:read'],
    }).expect(200);
    expect(ok.body.permissions).toEqual(['branches:read', 'staff:read', 'tenant:read']);
    await call(staff, 'get', '/api/v1/staff').expect(200); // immediately effective
    const audit = await call(C.owner, 'get', '/api/v1/audit-logs?category=ROLE').expect(200);
    expect(audit.body.items[0].action).toBe('ROLE_PERMISSIONS_CHANGED');
  });

  it('removing or suspending a member cuts access immediately', async () => {
    const C = await createTenant(t, admin, 'rbac5');
    const x = await addStaff(t, C.owner, { prefix: 'x' });
    const y = await addStaff(t, C.owner, { prefix: 'y' });
    await call(x.session, 'get', '/api/v1/branches').expect(200);
    await stepUp(t, C.owner);
    await call(C.owner, 'delete', `/api/v1/staff/${x.membershipId}`).expect(204);
    await call(x.session, 'get', '/api/v1/branches').expect(403);
    await call(x.session, 'get', '/api/v1/me').expect(200); // the identity itself is fine
    await call(C.owner, 'patch', `/api/v1/staff/${y.membershipId}`, { status: 'SUSPENDED' }).expect(
      200,
    );
    await call(y.session, 'get', '/api/v1/branches').expect(403);
    await call(C.owner, 'patch', `/api/v1/staff/${y.membershipId}`, { status: 'ACTIVE' }).expect(
      200,
    );
    await call(y.session, 'get', '/api/v1/branches').expect(200);
    const list = (await call(C.owner, 'get', '/api/v1/staff').expect(200)).body.items;
    expect(list.map((m: { id: string }) => m.id)).not.toContain(x.membershipId); // soft-removed members are not listed
  });

  it('branch access control: restricted staff see and touch only their branches and cannot widen access', async () => {
    const C = await createTenant(t, admin, 'rbac6');
    await stepUp(t, C.owner);
    const dha = (
      await call(C.owner, 'post', '/api/v1/branches', { name: 'DHA Branch', code: 'dha' }).expect(
        201,
      )
    ).body;
    expect(dha.code).toBe('DHA');
    await call(C.owner, 'post', '/api/v1/branches', { name: 'Dup', code: 'DHA' }).expect(409);
    const main = (await call(C.owner, 'get', '/api/v1/branches').expect(200)).body.items.find(
      (b: { isDefault: boolean }) => b.isDefault,
    );

    const scoped = await addStaff(t, C.owner, {
      allBranches: false,
      branchIds: [dha.id],
      prefix: 'scoped',
    });
    const list = await call(scoped.session, 'get', '/api/v1/branches').expect(200);
    expect(list.body.items.map((b: { id: string }) => b.id)).toEqual([dha.id]);
    await call(scoped.session, 'get', `/api/v1/branches/${main.id}`).expect(404);
    await call(scoped.session, 'get', `/api/v1/branches/${dha.id}`).expect(200);

    const mgr = await addStaff(t, C.owner, {
      roleCodes: ['MANAGER'],
      allBranches: false,
      branchIds: [dha.id],
      prefix: 'scopedmgr',
    });
    await call(mgr.session, 'post', '/api/v1/branches', { name: 'New', code: 'NEW' }).expect(403);
    await call(mgr.session, 'patch', `/api/v1/branches/${main.id}`, { name: 'Hijack' }).expect(404);
    await stepUp(t, mgr.session);
    await call(mgr.session, 'post', '/api/v1/staff', { ...staffBody(), allBranches: true }).expect(
      403,
    );
    await call(mgr.session, 'post', '/api/v1/staff', {
      ...staffBody(),
      allBranches: false,
      branchIds: [main.id],
    }).expect(403);
    await call(mgr.session, 'post', '/api/v1/staff', {
      ...staffBody(),
      allBranches: false,
      branchIds: [dha.id],
    }).expect(201);

    await call(C.owner, 'delete', `/api/v1/branches/${main.id}`).expect(409); // default branch is protected
    await call(C.owner, 'delete', `/api/v1/branches/${dha.id}`).expect(204);
    const after = await call(C.owner, 'get', '/api/v1/branches').expect(200);
    expect(after.body.items.map((b: { id: string }) => b.id)).not.toContain(dha.id);
  });

  it('a suspended restaurant is locked out immediately and works again after reactivation', async () => {
    const D = await createTenant(t, admin, 'susp');
    const { session: staff } = await addStaff(t, D.owner);
    await call(staff, 'get', '/api/v1/branches').expect(200);

    await stepUp(t, admin);
    await call(admin, 'patch', `/api/v1/platform/tenants/${D.id}/status`, {
      status: 'SUSPENDED',
      reason: 'Unpaid subscription',
    }).expect(200);
    for (const s of [D.owner, staff]) {
      const res = await call(s, 'get', '/api/v1/tenant').expect(403);
      expect(res.body.code).toBe('tenant_suspended');
    }
    const audit = await call(
      admin,
      'get',
      '/api/v1/platform/audit-logs?category=PLATFORM&limit=100',
    ).expect(200);
    expect(
      audit.body.items.some(
        (e: { action: string; tenantId: string }) =>
          e.action === 'TENANT_SUSPENDED' && e.tenantId === D.id,
      ),
    ).toBe(true);

    await call(admin, 'patch', `/api/v1/platform/tenants/${D.id}/status`, {
      status: 'ACTIVE',
    }).expect(200);
    await call(staff, 'get', '/api/v1/branches').expect(200);
    await call(admin, 'patch', `/api/v1/platform/tenants/${randomUuid()}/status`, {
      status: 'SUSPENDED',
    }).expect(404);
  });

  it('restaurant profile: Owner edits (audited), Manager cannot', async () => {
    const C = await createTenant(t, admin, 'prof');
    const mgr = await addStaff(t, C.owner, { roleCodes: ['MANAGER'], prefix: 'mgr' });
    await call(mgr.session, 'patch', '/api/v1/tenant', { name: 'Nope Cafe' }).expect(403);
    const res = await call(C.owner, 'patch', '/api/v1/tenant', {
      name: 'Better Cafe',
      timezone: 'Asia/Karachi',
      contactEmail: 'hello@better.example',
    }).expect(200);
    expect(res.body.name).toBe('Better Cafe');
    expect(res.body.settings.contactEmail).toBe('hello@better.example');
    const audit = await call(C.owner, 'get', '/api/v1/audit-logs?category=TENANT').expect(200);
    expect(audit.body.items[0].action).toBe('TENANT_UPDATED');
  });

  it('the audit log is read-only through the API: no route can create, change or delete entries', async () => {
    const C = await createTenant(t, admin, 'audit');
    const first = (await call(C.owner, 'get', '/api/v1/audit-logs?limit=1').expect(200)).body
      .items[0];
    for (const method of ['post', 'patch', 'put', 'delete'] as const) {
      await call(C.owner, method, '/api/v1/audit-logs', { action: 'FAKE' }).expect(404);
      await call(C.owner, method, `/api/v1/audit-logs/${first.id}`, { action: 'FAKE' }).expect(404);
    }
    await call(C.owner, 'post', '/api/v1/branches', { name: 'Branch One', code: 'B1' }).expect(201);
    await call(C.owner, 'post', '/api/v1/branches', { name: 'Branch Two', code: 'B2' }).expect(201);
    const page1 = await call(C.owner, 'get', '/api/v1/audit-logs?limit=2').expect(200);
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.nextCursor).not.toBeNull();
    const page2 = await call(
      C.owner,
      'get',
      `/api/v1/audit-logs?limit=2&cursor=${page1.body.nextCursor}`,
    ).expect(200);
    expect(page2.body.items[0].id).not.toBe(page1.body.items[0].id);
  });
});

const randomUuid = (): string => '00000000-0000-4000-8000-0000000000aa';
