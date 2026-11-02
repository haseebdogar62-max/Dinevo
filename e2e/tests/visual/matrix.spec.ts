import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { contextFor, createSessions, openPage, type Combo } from '../../support/browser';
import { PAGES, VIEWPORTS, type ViewportName } from '../../support/pages';

/**
 * Design quality gate evidence: every screen at three sizes, light and dark, English LTR and Urdu RTL.
 * Each capture is checked for horizontal overflow, console errors and WCAG 2.2 AA violations (axe).
 */
const OUT = resolve(__dirname, '../../../docs/test-reports/visual/phase-1');
const THEMES = ['light', 'dark'] as const;
const LOCALES = ['en', 'ur'] as const;

interface Result {
  app: string;
  page: string;
  viewport: string;
  theme: string;
  locale: string;
  overflow: boolean;
  consoleErrors: string[];
  violations: Array<{ id: string; impact: string; nodes: number; help: string }>;
  image: string;
}
const results: Result[] = [];

test.describe.configure({ mode: 'serial' });

for (const app of ['admin', 'super', 'customer'] as const) {
  for (const viewport of Object.keys(VIEWPORTS) as ViewportName[]) {
    test(`${app} at ${viewport}`, async ({ browser }) => {
      test.setTimeout(900_000);
      await createSessions(browser, [app]);
      for (const theme of THEMES) {
        for (const locale of LOCALES) {
          const combo: Combo = { viewport, theme, locale };
          for (const auth of [false, true]) {
            const defs = PAGES.filter((p) => p.app === app && p.auth === auth);
            if (defs.length === 0) continue;
            const ctx = await contextFor(browser, app, combo, auth);
            const page = await ctx.newPage();
            const errors: string[] = [];
            page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
            page.on('console', (m) => {
              // The browser logs a console line for failed requests; only unexpected failures matter here.
              if (m.type() === 'error') errors.push(m.text().slice(0, 160));
            });
            for (const def of defs) {
              errors.length = 0;
              await openPage(page, def);
              const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth > window.innerWidth + 1,
              );
              const axe = await new AxeBuilder({ page })
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
                .analyze();
              const file = `${app}/${def.name}__${viewport}__${theme}__${locale}.jpg`;
              mkdirSync(resolve(OUT, app), { recursive: true });
              await page.screenshot({
                path: resolve(OUT, file),
                fullPage: true,
                type: 'jpeg',
                quality: 55,
              });
              results.push({
                app,
                page: def.name,
                viewport,
                theme,
                locale,
                overflow,
                consoleErrors: [...errors],
                violations: axe.violations.map((v) => ({
                  id: v.id,
                  impact: v.impact ?? 'minor',
                  nodes: v.nodes.length,
                  help: v.help,
                })),
                image: file,
              });
            }
            await ctx.close();
          }
        }
      }
    });
  }
}

test.afterAll(async () => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(resolve(OUT, 'results.json'), JSON.stringify(results, null, 2));
  const bad = results.filter(
    (r) => r.overflow || r.consoleErrors.length > 0 || r.violations.length > 0,
  );
  const lines = [
    '# Phase 1 visual quality gate: evidence',
    '',
    `Captures: **${results.length}** (screens x 3 sizes x light/dark x English/Urdu). Real API, real data, production builds.`,
    `Failing captures: **${bad.length}**.`,
    '',
    '| Check | Count |',
    '|---|---|',
    `| Horizontal overflow | ${results.filter((r) => r.overflow).length} |`,
    `| Console or page errors | ${results.filter((r) => r.consoleErrors.length).length} |`,
    `| axe violations (WCAG 2.2 AA) | ${results.filter((r) => r.violations.length).length} |`,
    '',
    ...(bad.length
      ? [
          '## Findings',
          '',
          ...bad
            .slice(0, 80)
            .map(
              (r) =>
                `- ${r.image}: ${[r.overflow ? 'overflow' : '', ...r.consoleErrors.map((e) => `console: ${e}`), ...r.violations.map((v) => `${v.impact} ${v.id} (${v.nodes})`)].filter(Boolean).join('; ')}`,
            ),
        ]
      : ['No findings.']),
  ];
  writeFileSync(resolve(OUT, 'REPORT.md'), lines.join('\n') + '\n');
});

test('no capture has overflow, console errors or accessibility violations', () => {
  const bad = results.filter(
    (r) => r.overflow || r.consoleErrors.length > 0 || r.violations.length > 0,
  );
  expect(
    bad.map(
      (r) =>
        `${r.image}: ${r.overflow ? 'overflow ' : ''}${r.consoleErrors.join('|')} ${r.violations.map((v) => `${v.impact}:${v.id}`).join(',')}`,
    ),
  ).toEqual([]);
});
