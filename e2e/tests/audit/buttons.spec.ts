import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { contextFor, createSessions, openPage } from '../../support/browser';
import { PAGES, type PageDef } from '../../support/pages';

/**
 * Button audit (design gate items 2 and 3): every control on every screen has a meaning, an accessible name,
 * the colour its action requires, a readable label, and a big enough touch target.
 */
const tokens = JSON.parse(
  readFileSync(resolve(__dirname, '../../../packages/design-tokens/generated/tokens.json'), 'utf8'),
) as {
  intents: Record<string, { fill: string; label: string }>;
};

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const parseRgb = (s: string) =>
  (/rgba?\((\d+), (\d+), (\d+)/.exec(s) ?? []).slice(1, 4).map(Number);
const lum = ([r, g, b]: number[]) => {
  const c = [r, g, b].map((v) => {
    const x = (v as number) / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number);
};
const ratio = (a: number[], b: number[]) =>
  (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

interface Found {
  tag: string;
  cls: string;
  name: string;
  hasAction: boolean;
  disabled: boolean;
  intent: string | null;
  gradient: string | null;
  href: string | null;
  w: number;
  h: number;
  bg: string;
  fg: string;
  bgImage: string;
  inline: boolean;
}

async function collect(page: Page): Promise<Found[]> {
  return page.evaluate(() => {
    const sel =
      'button, a[href], [role=button], [role=tab], [role=menuitem], [role=radio], [role=combobox]';
    const out: Found[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (
        r.width === 0 ||
        r.height === 0 ||
        cs.visibility === 'hidden' ||
        el.closest('[hidden], [aria-hidden=true]') ||
        el.id === '__next-route-announcer__'
      )
        continue;
      if (el.closest('nextjs-portal')) continue;
      const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'));
      const props = (
        key ? (el as unknown as Record<string, Record<string, unknown>>)[key] : {}
      ) as Record<string, unknown>;
      const isLink = el.tagName === 'A';
      const href = el.getAttribute('href');
      const form = el.closest('form');
      const fkey = form ? Object.keys(form).find((k) => k.startsWith('__reactProps$')) : undefined;
      const fprops = (
        fkey && form ? (form as unknown as Record<string, Record<string, unknown>>)[fkey] : {}
      ) as Record<string, unknown>;
      const submits =
        el.getAttribute('type') === 'submit' && typeof fprops?.onSubmit === 'function';
      const hasAction = isLink
        ? Boolean(href && href !== '#')
        : typeof props?.onClick === 'function' || submits;
      out.push({
        tag: el.tagName.toLowerCase(),
        cls: el.className?.toString?.() ?? '',
        // Accessible-name sources in the order browsers use them: aria-labelledby, aria-label, a <label for>, content, title.
        name: (
          (el.getAttribute('aria-labelledby') || '')
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent ?? '')
            .join(' ')
            .trim() ||
          el.getAttribute('aria-label') ||
          Array.from((el as HTMLButtonElement).labels ?? [])
            .map((l) => l.textContent ?? '')
            .join(' ')
            .trim() ||
          el.textContent ||
          el.getAttribute('title') ||
          ''
        )
          .trim()
          .slice(0, 60),
        hasAction,
        disabled:
          (el as HTMLButtonElement).disabled === true ||
          el.getAttribute('aria-disabled') === 'true',
        intent: el.getAttribute('data-intent'),
        gradient: el.getAttribute('data-gradient'),
        href,
        w: Math.round(r.width),
        h: Math.round(r.height),
        bg: cs.backgroundColor,
        fg: cs.color,
        bgImage: cs.backgroundImage,
        inline: isLink && !el.className && cs.display === 'inline',
      });
    }
    return out;
  });
}

test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ browser }) => {
  await createSessions(browser);
});

const SIZES = [
  {
    name: 'desktop',
    combo: { viewport: 'desktop' as const, theme: 'light' as const, locale: 'en' as const },
  },
  {
    name: 'mobile',
    combo: { viewport: 'mobile' as const, theme: 'light' as const, locale: 'en' as const },
  },
];

for (const size of SIZES) {
  test(`every control is meaningful, coloured by its action and readable (${size.name})`, async ({
    browser,
  }) => {
    test.setTimeout(600_000);
    const problems: string[] = [];
    let controls = 0;
    const apps: Array<PageDef['app']> = ['admin', 'super', 'customer'];
    for (const app of apps) {
      for (const auth of [false, true]) {
        const defs = PAGES.filter((p) => p.app === app && p.auth === auth);
        if (!defs.length) continue;
        const ctx = await contextFor(browser, app, size.combo, auth);
        const page = await ctx.newPage();
        for (const def of defs) {
          await openPage(page, def);
          for (const c of await collect(page)) {
            controls += 1;
            const where = `${app}${def.path} "${c.name}" (${c.cls.split(' ').slice(0, 3).join(' ')})`;
            if (!c.name) problems.push(`${where}: no accessible name`);
            if (!c.hasAction && !c.disabled && !c.cls.includes('cos-skip'))
              problems.push(`${where}: control with no action`);
            if (
              c.cls.includes('cos-btn') &&
              !c.cls.includes('cos-iconbtn--ghost') &&
              !c.intent &&
              !c.gradient
            )
              problems.push(`${where}: button without an intent or gradient`);
            if (c.intent && !c.disabled && !c.cls.includes('cos-iconbtn--ghost')) {
              const want = tokens.intents[c.intent];
              if (!want) problems.push(`${where}: unknown intent ${c.intent}`);
              else {
                const bg = parseRgb(c.bg);
                if (bg.join() !== rgb(want.fill).join())
                  problems.push(`${where}: ${c.intent} fill ${bg.join(',')} is not ${want.fill}`);
                const r = ratio(parseRgb(c.fg), bg);
                if (r < 4.5) problems.push(`${where}: label contrast ${r.toFixed(2)} below 4.5`);
              }
            }
            if (c.gradient && !c.bgImage.includes('linear-gradient'))
              problems.push(`${where}: gradient button without a gradient`);
            const needsBigTarget =
              /cos-(btn|iconbtn|filterchip|segment__btn|tab|nav__item|menu__trigger|linkbtn|th-sort)/.test(
                c.cls,
              ) && !c.inline;
            if (
              size.name === 'mobile' &&
              needsBigTarget &&
              Math.min(c.w, c.h) < 44 &&
              !c.cls.includes('cos-th-sort')
            )
              problems.push(`${where}: touch target ${c.w}x${c.h} is under 44 px`);
          }
        }
        await ctx.close();
      }
    }
    expect(controls).toBeGreaterThan(150);
    expect(problems).toEqual([]);
  });
}
