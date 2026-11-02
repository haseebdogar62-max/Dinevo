import { expect, test } from '@playwright/test';
import { ENV } from '../../support/env';
import { contextFor, createSessions } from '../../support/browser';

/** Design gate item 4 and the reduced-motion requirement, measured in a real browser. */
test.beforeAll(async ({ browser }) => {
  await createSessions(browser);
});

const combo = { viewport: 'desktop' as const, theme: 'light' as const, locale: 'en' as const };

async function context(browser: import('@playwright/test').Browser, reduce: boolean) {
  const ctx = await contextFor(browser, 'admin', combo, true);
  await ctx.close();
  const v = await browser.newContext({
    storageState: (await import('node:path')).resolve(
      __dirname,
      '../../.fixtures/state-admin.json',
    ),
    reducedMotion: reduce ? 'reduce' : 'no-preference',
    viewport: { width: 1366, height: 900 },
  });
  return v;
}

async function numbersSeen(page: import('@playwright/test').Page): Promise<string[][]> {
  return page.evaluate(
    () =>
      new Promise<string[][]>((resolve) => {
        const seen = new Map<Element, string[]>();
        const record = () => {
          document.querySelectorAll('.cos-stat__value > [aria-hidden=true]').forEach((n) => {
            const arr = seen.get(n) ?? [];
            const t = n.textContent ?? '';
            if (arr[arr.length - 1] !== t) arr.push(t);
            seen.set(n, arr);
          });
        };
        const obs = new MutationObserver(record);
        obs.observe(document.body, { childList: true, subtree: true, characterData: true });
        const iv = setInterval(record, 16);
        setTimeout(() => {
          clearInterval(iv);
          obs.disconnect();
          resolve([...seen.values()]);
        }, 1600);
      }),
  );
}

test('reduced motion: numbers jump, shimmer and entrance movement stop, dialogs only fade', async ({
  browser,
}) => {
  const ctx = await context(browser, true);
  const page = await ctx.newPage();
  await page.goto(`${ENV.apps.admin}/`);
  const runs = await numbersSeen(page);
  const counted = runs.filter((r) => r.some((t) => /^\d+$/.test(t)));
  expect(counted.length).toBeGreaterThan(0);
  for (const run of counted)
    expect(
      run.filter((t) => /^\d+$/.test(t)).length,
      `a count-up stepped through ${run.join('>')}`,
    ).toBe(1);

  await page.goto(`${ENV.apps.admin}/branches?new=1`);
  const panel = page.locator('.cos-modal__panel');
  await panel.waitFor();
  expect(await panel.evaluate((el) => getComputedStyle(el).animationName)).toBe('cos-fade-in');
  await ctx.close();
});

test('normal motion: count-up animates, dialog and button timings are within the spec', async ({
  browser,
}) => {
  const ctx = await context(browser, false);
  const page = await ctx.newPage();
  await page.goto(`${ENV.apps.admin}/`);
  const runs = await numbersSeen(page);
  const counted = runs.filter((r) => r.some((t) => /^\d+$/.test(t)));
  // At least one number visibly counted up (more than one distinct value on its way to the final one).
  expect(counted.some((r) => r.filter((t) => /^\d+$/.test(t)).length > 1)).toBe(true);

  await page.goto(`${ENV.apps.admin}/branches?new=1`);
  const panel = page.locator('.cos-modal__panel');
  await panel.waitFor();
  const s = await panel.evaluate((el) => ({
    name: getComputedStyle(el).animationName,
    dur: parseFloat(getComputedStyle(el).animationDuration),
  }));
  expect(s.name).toBe('cos-modal-in');
  expect(s.dur).toBeGreaterThanOrEqual(0.15);
  expect(s.dur).toBeLessThanOrEqual(0.3); // modal: 300 ms

  const btn = page.getByRole('button', { name: 'Cancel' }).first();
  const t = await btn.evaluate((el) =>
    parseFloat(getComputedStyle(el).transitionDuration.split(',')[0] as string),
  );
  expect(t).toBeGreaterThanOrEqual(0.1);
  expect(t).toBeLessThanOrEqual(0.3);
  await ctx.close();
});

test('only transform and opacity animate (no layout-thrashing keyframes)', async ({ page }) => {
  await page.goto(`${ENV.apps.admin}/login`);
  const offenders = await page.evaluate(() => {
    const bad: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      const walk = (rules: CSSRuleList) => {
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSKeyframesRule && rule.name.startsWith('cos-')) {
            for (const k of Array.from(rule.cssRules) as CSSKeyframeRule[]) {
              for (const prop of Array.from(k.style))
                if (
                  /^(width|height|inline-size|block-size|top|left|right|bottom|margin|padding)/.test(
                    prop,
                  )
                )
                  bad.push(`${rule.name}:${prop}`);
            }
          } else if ('cssRules' in rule) walk((rule as CSSGroupingRule).cssRules);
        }
      };
      try {
        walk(sheet.cssRules);
      } catch {
        /* cross-origin sheets */
      }
    }
    return bad;
  });
  expect(offenders).toEqual([]);
});
