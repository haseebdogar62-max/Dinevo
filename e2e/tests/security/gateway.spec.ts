import { expect, test } from '@playwright/test';
import { ENV } from '../../support/env';
import { loadFixtures } from '../../support/seed';
import { signIn } from '../../support/ui';

const fx = loadFixtures();
const admin = ENV.apps.admin;

test.describe('the same-origin API gateway', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, 'admin', fx.manager);
  });

  test('only allow-listed API areas are reachable', async ({ page }) => {
    const status = (method: string, path: string, body?: unknown) =>
      page.evaluate(
        async ([m, p, b]) =>
          (
            await fetch(`/api/cafeos/${p}`, {
              method: m as string,
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: b ? JSON.stringify(b) : undefined,
            })
          ).status,
        [method, path, body] as const,
      );
    expect(await status('GET', 'me')).toBe(200);
    expect(await status('GET', 'platform/tenants')).toBe(404); // platform area is not exposed by the restaurant app
    expect(await status('POST', 'auth/login', { email: 'a@b.c', password: 'x' })).toBe(404); // sign-in only through the BFF
    expect(await status('POST', 'auth/refresh', { refreshToken: 'x'.repeat(30) })).toBe(404);
    expect(
      await status('POST', 'auth/switch-tenant', {
        tenantId: '00000000-0000-4000-8000-000000000000',
      }),
    ).toBe(404);
    expect(await status('GET', '..%2Fhealth/live')).toBe(404); // path tricks
    expect(await status('GET', 'me%2F..%2Fauth%2Fsessions')).toBe(404); // encoded slashes cannot smuggle a path
  });

  test('cross-site requests are refused', async ({ page, context }) => {
    const cookies = (await context.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
    const res = await page.request.post(`${admin}/api/auth/logout`, {
      headers: { origin: 'https://evil.example', cookie: cookies },
    });
    expect(res.status()).toBe(403);
    const res2 = await page.request.patch(`${admin}/api/cafeos/me`, {
      headers: {
        origin: 'https://evil.example',
        'content-type': 'application/json',
        cookie: cookies,
      },
      data: { displayName: 'Hacked' },
    });
    expect(res2.status()).toBe(403);
  });

  test('a manager is refused what the role does not allow, even by calling the gateway directly', async ({
    page,
  }) => {
    const status = await page.evaluate(
      async () =>
        (
          await fetch('/api/cafeos/tenant', {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: 'Renamed By Manager' }),
          })
        ).status,
    );
    expect(status).toBe(403);
  });

  test('one restaurant cannot read another restaurant by id', async ({ page }) => {
    const { apiToken } = await import('../../support/ui');
    const { api } = await import('../../support/api');
    const other = await api<{ items: Array<{ id: string }> }>('GET', '/branches', {
      token: await apiToken(fx.otherOwner),
    });
    const foreignBranch = other.body.items[0]!.id;
    const status = await page.evaluate(
      async (id) =>
        (await fetch(`/api/cafeos/branches/${id}`, { credentials: 'same-origin' })).status,
      foreignBranch,
    );
    expect(status).toBe(404);
    const patch = await page.evaluate(
      async (id) =>
        (
          await fetch(`/api/cafeos/branches/${id}`, {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: 'x' }),
          })
        ).status,
      foreignBranch,
    );
    expect([403, 404]).toContain(patch);
  });
});
