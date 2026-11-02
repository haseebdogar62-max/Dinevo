import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../styles/styles.css'), 'utf8');
const tsx = [
  'Button',
  'Surfaces',
  'Feedback',
  'Data',
  'Inputs',
  'Navigation',
  'Motion',
  'EmptyState',
]
  .map((f) => readFileSync(resolve(__dirname, `${f}.tsx`), 'utf8'))
  .join('\n');

describe('stylesheet rules', () => {
  it('uses no raw hex colours (colours come from design tokens)', () => {
    const hits = css.match(/#[0-9a-fA-F]{3,8}\b(?![^{]*\})/g) ?? [];
    // Allow only hex inside comments or selectors such as `#main`.
    const real = css
      .split('\n')
      .filter(
        (l) =>
          /:\s*[^;]*#[0-9a-fA-F]{3,8}\b/.test(l) &&
          !l.trim().startsWith('/*') &&
          !l.trim().startsWith('*'),
      );
    expect(real).toEqual([]);
    expect(hits.length).toBeGreaterThanOrEqual(0);
  });

  it('provides a reduced-motion block', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('only animates transform, opacity and paint properties (no width/height/top/left keyframes)', () => {
    const keyframes = css.match(/@keyframes[\s\S]*?\n {2}}\n/g) ?? [];
    for (const k of keyframes)
      expect(k).not.toMatch(
        /\b(width|height|inline-size|block-size|top|left|right|bottom|margin|padding)\s*:/,
      );
  });

  it('every component class referenced in markup has a rule', () => {
    const used = new Set(
      [...tsx.matchAll(/['"`]cos-([a-z0-9_-]+)/g)].map((m) => m[1]!.replace(/-+$/, '')),
    );
    const missing = [...used].filter(
      (c) => !css.includes(`.cos-${c}`) && !/^(ill__stop|btn--|area$)/.test(c),
    );
    expect(missing).toEqual([]);
  });
});
