import {
  createSuperAdmin,
  createTenant,
  createTestApp,
  http,
  bearer,
  type TestApp,
} from './helpers';

describe('smoke: the real application boots and the main flow works end to end', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  it('serves liveness and readiness probes without internals', async () => {
    const live = await http(t).get('/health/live').expect(200);
    expect(live.body).toEqual({ status: 'ok' });
    const ready = await http(t).get('/health/ready').expect(200);
    expect(ready.body).toEqual({ status: 'ready' });
  });

  it('Super Admin creates a restaurant and the owner signs in with MFA', async () => {
    const admin = await createSuperAdmin(t);
    const tenant = await createTenant(t, admin);
    expect(tenant.owner.tenantId).toBe(tenant.id);
    const me = await http(t).get('/api/v1/me').set(bearer(tenant.owner)).expect(200);
    expect(me.body.memberships[0].roleCodes).toEqual(['OWNER']);
    const current = await http(t).get('/api/v1/tenant').set(bearer(tenant.owner)).expect(200);
    expect(current.body.slug).toBe(tenant.slug);
  });
});
