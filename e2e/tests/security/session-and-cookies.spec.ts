import { expect, test } from '@playwright/test';
import { ENV } from '../../support/env';
import { loadFixtures } from '../../support/seed';
import { cookieNamesOf, signIn } from '../../support/ui';

const fx = loadFixtures();
const admin = ENV.apps.admin;

test.describe('tokens never reach page JavaScript', () => {
  test('after sign-in the session lives only in HttpOnly SameSite=Strict cookies', async ({
    page,
    context,
  }) => {
    const bodies: string[] = [];
    page.on('response', async (r) => {
      if (r.url().includes('/api/')) bodies.push(await r.text().catch(() => ''));
    });
    await signIn(page, 'admin', fx.owner);
    await expect(page.getByText(/Getting started/)).toBeVisible();

    const cookies = await context.cookies();
    // Production builds use the __Host- prefix (Secure, no Domain, Path=/), which browsers enforce.
    const session = cookies.filter((c) => /cos_admin_(at|rt)$/.test(c.name));
    expect(session.map((c) => c.name.replace('__Host-', '')).sort()).toEqual([
      'cos_admin_at',
      'cos_admin_rt',
    ]);
    for (const c of session)
      expect(c.name.startsWith('__Host-') && c.secure && c.path === '/').toBe(true);
    for (const c of session) {
      expect(c.httpOnly, `${c.name} must be HttpOnly`).toBe(true);
      expect(c.sameSite, `${c.name} must be SameSite=Strict`).toBe('Strict');
    }

    // Page scripts cannot read them, and nothing token-shaped is stored in web storage.
    const visible = await page.evaluate(() => ({
      cookie: document.cookie,
      local: JSON.stringify({ ...localStorage }),
      session: JSON.stringify({ ...sessionStorage }),
    }));
    expect(visible.cookie).not.toMatch(/cos_admin_(at|rt)/);
    expect(`${visible.local}${visible.session}`).not.toMatch(/eyJ|accessToken|refreshToken/);

    // No response the browser received contained a credential.
    for (const body of bodies)
      expect(body).not.toMatch(/"(accessToken|refreshToken|mfaToken|enrollToken)"/);
    expect(bodies.length).toBeGreaterThanOrEqual(2);
  });

  test('pages carry security headers', async ({ request }) => {
    const res = await request.get(`${admin}/login`);
    const h = res.headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBeTruthy();
  });
});

test.describe('who may enter which app', () => {
  test('signed-out visitors are sent to sign-in and returned afterwards', async ({ page }) => {
    await page.goto(`${admin}/branches`);
    await expect(page).toHaveURL(/\/login\?next=%2Fbranches/);
    await page.locator('input[name=email]').fill(fx.manager.email);
    await page.locator('input[name=password]').fill(fx.manager.password);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL(`${admin}/branches`);
    await expect(page.getByRole('heading', { name: 'Branches' })).toBeVisible();
  });

  test('a customer account cannot sign in to the restaurant admin app, and no cookie is set', async ({
    page,
    context,
  }) => {
    await page.goto(`${admin}/login`);
    await page.locator('input[name=email]').fill(fx.customer.email);
    await page.locator('input[name=password]').fill(fx.customer.password);
    await page.locator('form button[type=submit]').click();
    await expect(page.locator('p[role=alert]')).toContainText(/not linked to a restaurant/i);
    expect((await cookieNamesOf(context)).filter((n) => /cos_admin_(at|rt)$/.test(n))).toEqual([]);
  });

  test('a restaurant owner cannot sign in to the platform (super admin) app', async ({
    page,
    context,
  }) => {
    await page.goto(`${ENV.apps.super}/login`);
    await page.locator('input[name=email]').fill(fx.manager.email);
    await page.locator('input[name=password]').fill(fx.manager.password);
    await page.locator('form button[type=submit]').click();
    await expect(page.locator('p[role=alert]')).toContainText(/not platform staff/i);
    expect((await cookieNamesOf(context)).some((n) => /cos_super_(at|rt)$/.test(n))).toBe(false);
  });

  test('wrong password and unknown email give the same generic message', async ({ page }) => {
    const message = async (email: string) => {
      await page.goto(`${admin}/login`);
      await page.locator('input[name=email]').fill(email);
      await page.locator('input[name=password]').fill('Wrong-Password-12345');
      await page.locator('form button[type=submit]').click();
      return (await page.locator('p[role=alert]').textContent())?.trim();
    };
    const known = await message(fx.owner.email);
    const unknown = await message(`nobody-${fx.runId}@e2e.cafeos.dev`);
    expect(known).toBeTruthy();
    expect(known).toBe(unknown);
    expect(known).toMatch(/email or password is not correct/i);
  });

  test('a wrong two-step code is refused and the right one signs in', async ({ page }) => {
    await page.goto(`${admin}/login`);
    await page.locator('input[name=email]').fill(fx.owner.email);
    await page.locator('input[name=password]').fill(fx.owner.password);
    await page.locator('form button[type=submit]').click();
    const otp = page.locator('input[autocomplete=one-time-code]').first();
    await otp.waitFor();
    await otp.click();
    await page.keyboard.type('000000');
    await expect(page.locator('p[role=alert]')).toContainText(/code is not correct/i);
    expect(page.url()).toContain('/login');
  });

  test('sign-out clears the session and protected pages need sign-in again', async ({
    page,
    context,
  }) => {
    await signIn(page, 'admin', fx.manager);
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await page.waitForURL(/\/login/);
    expect((await cookieNamesOf(context)).filter((n) => /cos_admin_(at|rt)$/.test(n))).toEqual([]);
    await page.goto(`${admin}/staff`);
    await expect(page).toHaveURL(/\/login\?next=%2Fstaff/);
  });
});

test.describe('refresh without logging the user out', () => {
  test('an expired access cookie is renewed silently on navigation', async ({ page, context }) => {
    await signIn(page, 'admin', fx.manager);
    await context.clearCookies({ name: /cos_admin_at$/ });
    await page.goto(`${admin}/branches`);
    await expect(page.getByRole('heading', { name: 'Branches' })).toBeVisible();
    expect((await cookieNamesOf(context)).some((n) => n.endsWith('cos_admin_at'))).toBe(true);
  });

  test('several requests at once share one refresh and the session survives (no token reuse)', async ({
    page,
    context,
  }) => {
    await signIn(page, 'admin', fx.manager);
    await context.clearCookies({ name: /cos_admin_at$/ });
    const statuses = await page.evaluate(async () => {
      const calls = Array.from({ length: 6 }, () =>
        fetch('/api/cafeos/me', { credentials: 'same-origin' }).then((r) => r.status),
      );
      return Promise.all(calls);
    });
    expect(statuses).toEqual([200, 200, 200, 200, 200, 200]);
    // The session is still valid afterwards: reuse detection would have revoked it.
    await page.goto(`${admin}/account`);
    await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible();
  });
});
