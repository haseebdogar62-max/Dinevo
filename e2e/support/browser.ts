import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { ENV } from './env';
import type { PageDef, ViewportName } from './pages';
import { VIEWPORTS } from './pages';
import { loadFixtures } from './seed';
import { signIn, type AppName } from './ui';

const fx = loadFixtures();
export const ACCOUNT_FOR: Record<AppName, typeof fx.owner> = {
  admin: fx.owner,
  super: fx.superAdmin,
  customer: fx.customer,
} as never;
const stateFile = (app: AppName) => resolve(__dirname, `../.fixtures/state-${app}.json`);

/**
 * Signs the given apps' users in through the real UI and saves each session for the matrix.
 * Call it at the start of every test that uses the sessions: access tokens are short-lived and refresh
 * tokens are single-use, so a state file saved long ago (or shared by many contexts after a refresh) is not valid.
 */
export async function createSessions(
  browser: Browser,
  apps: AppName[] = ['admin', 'super', 'customer'],
): Promise<void> {
  mkdirSync(dirname(stateFile('admin')), { recursive: true });
  for (const app of apps) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();
    await signIn(page, app, ACCOUNT_FOR[app], { expectUrl: `${ENV.apps[app]}/` });
    await ctx.storageState({ path: stateFile(app) });
    await ctx.close();
  }
}

export interface Combo {
  viewport: ViewportName;
  theme: 'light' | 'dark';
  locale: 'en' | 'ur';
}

export async function contextFor(
  browser: Browser,
  app: AppName,
  c: Combo,
  auth: boolean,
): Promise<BrowserContext> {
  const v = VIEWPORTS[c.viewport];
  const ctx = await browser.newContext({
    viewport: { width: v.width, height: v.height },
    isMobile: v.isMobile,
    hasTouch: v.hasTouch,
    colorScheme: c.theme,
    reducedMotion: 'reduce',
    storageState: auth ? stateFile(app) : undefined,
  });
  const url = ENV.apps[app];
  await ctx.addCookies([
    { name: 'cos_theme', value: c.theme, url },
    { name: 'cos_locale', value: c.locale, url },
  ]);
  return ctx;
}

export async function openPage(page: Page, def: PageDef): Promise<void> {
  await page.goto(`${ENV.apps[def.app]}${def.path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(def.ready, { state: 'attached', timeout: 25_000 });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(450);
}
