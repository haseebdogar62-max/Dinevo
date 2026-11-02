import { expect, type Page, type BrowserContext } from '@playwright/test';
import { api } from './api';
import { ENV } from './env';
import type { Account } from './seed';
import { freshCode } from './totp';

export type AppName = keyof typeof ENV.apps;

/** Fills the real sign-in form. Handles the two-step code when the account has one. */
export async function signIn(
  page: Page,
  app: AppName,
  account: Account,
  opts: { expectUrl?: string | RegExp } = {},
): Promise<void> {
  const base = ENV.apps[app];
  await page.goto(`${base}/login`);
  await page.locator('input[name=email]').fill(account.email);
  await page.locator('input[name=password]').fill(account.password);
  await page.locator('form button[type=submit]').click();
  if (account.secret) {
    const otp = page.locator('input[autocomplete=one-time-code]').first();
    await otp.waitFor();
    await otp.click();
    await page.keyboard.type(await freshCode(account.email, account.secret));
  }
  await page.waitForURL(opts.expectUrl ?? `${base}/`, { timeout: 20_000 });
}

export async function cookieNamesOf(ctx: BrowserContext): Promise<string[]> {
  return (await ctx.cookies()).map((c) => c.name);
}

/** Signs in to the API directly (no browser) and returns an access token for preparing data. */
export async function apiToken(account: Account): Promise<string> {
  const first = await api<{ status: string; mfaToken?: string; accessToken?: string }>(
    'POST',
    '/auth/login',
    { body: { email: account.email, password: account.password } },
  );
  if (first.body.status === 'AUTHENTICATED') return first.body.accessToken as string;
  const code = await freshCode(account.email, account.secret as string);
  const done = await api<{ accessToken: string }>('POST', '/auth/mfa/verify', {
    body: { mfaToken: first.body.mfaToken, code },
  });
  expect(done.status).toBe(200);
  return done.body.accessToken;
}

/** If the app asks "Confirm it is you" (step-up), answers it like a real user would. */
export async function confirmIfAsked(page: Page, account: Account): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'Confirm it is you' });
  const shown = await dialog.waitFor({ state: 'visible', timeout: 4000 }).then(
    () => true,
    () => false,
  );
  if (!shown) return;
  await dialog.locator('input[type=password]').fill(account.password);
  if (account.secret) {
    await dialog.locator('input[autocomplete=one-time-code]').first().click();
    await page.keyboard.type(await freshCode(account.email, account.secret));
  }
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await dialog.waitFor({ state: 'hidden' });
}
