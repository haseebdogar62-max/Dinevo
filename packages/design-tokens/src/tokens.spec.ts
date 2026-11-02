import {
  INTENTS,
  MODULES,
  STATUSES,
  WCAG_AA_TEXT,
  WCAG_AA_UI,
  accentChip,
  animations,
  breakpoints,
  contrastRatio,
  durations,
  gradients,
  intents,
  moduleAccents,
  neutrals,
  palette,
  radius,
  sampleGradient,
  spacing,
  statuses,
  typeScale,
} from './index';
import { OUTPUTS } from './outputs';

const HEX = /^#[0-9A-F]{6}$/;
const ratio = contrastRatio;

describe('contrast helper', () => {
  it('matches the WCAG reference values', () => {
    expect(ratio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(ratio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    // Values quoted in docs/DESIGN_SYSTEM.md
    expect(ratio('#6C4CF1', '#FFFFFF')).toBeCloseTo(5.33, 2);
    expect(ratio('#12863D', '#FFFFFF')).toBeCloseTo(4.66, 2);
    expect(ratio('#06B6D4', '#111827')).toBeCloseTo(7.31, 2);
  });
});

describe('palette', () => {
  it('uses only valid upper-case hex values', () => {
    for (const [name, hex] of Object.entries(palette))
      expect({ name, ok: HEX.test(hex) }).toEqual({ name, ok: true });
  });
  it('contains every colour the owner listed', () => {
    for (const n of [
      'purple',
      'violet',
      'pink',
      'blue',
      'cyan',
      'teal',
      'green',
      'orange',
      'yellow',
      'red',
      'dark',
      'light',
    ]) {
      expect(palette).toHaveProperty(n);
    }
  });
});

describe('action colours (buttons)', () => {
  it('has the colours the owner asked for', () => {
    expect(intents.save.hue).toBe('green');
    expect(intents.confirm.hue).toBe('green');
    expect(intents.add.hue).toBe('blue');
    expect(intents.edit.hue).toBe('orange');
    expect(intents.delete.hue).toBe('red');
    expect(intents.print.hue).toBe('purple');
    expect(intents.search.hue).toBe('cyan');
    expect(intents.export.hue).toBe('teal');
    expect(intents.cancel.hue).toBe('grey');
    expect(intents.dashboard.hue).toBe('indigo');
  });

  it.each(INTENTS.map((i) => [i]))('%s: label passes 4.5:1 in rest, hover and pressed', (name) => {
    const c = intents[name];
    expect(ratio(c.label, c.fill)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    expect(ratio(c.label, c.fillHover)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    expect(ratio(c.label, c.fillPressed)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
  });

  it('keeps the vivid hue for light colours (dark label) and deepens the rest', () => {
    expect(intents.search.fill).toBe(palette.cyan);
    expect(intents.edit.fill).toBe(palette.orange);
    expect(intents.warning.fill).toBe(palette.yellow);
    expect(intents.delete.fill).not.toBe(palette.red);
  });
});

describe('gradients', () => {
  it.each(Object.keys(gradients).map((g) => [g]))(
    '%s: every sampled point behind a button label passes 4.5:1',
    (name) => {
      const g = gradients[name as keyof typeof gradients];
      for (const colour of sampleGradient(g.button[0], g.button[1], 21)) {
        expect(ratio(g.buttonLabel, colour)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
      }
    },
  );
  it('decorative stops are the vivid owner colours', () => {
    expect(gradients.brand.decorative).toEqual([palette.purple, palette.pink]);
    expect(gradients.ocean.decorative).toEqual([palette.blue, palette.teal]);
    expect(gradients.sunset.decorative).toEqual([palette.orange, palette.red]);
    expect(gradients.royal.decorative).toEqual([palette.purple, palette.blue]);
  });
});

describe.each(['light', 'dark'] as const)('%s theme neutrals', (theme) => {
  const n = neutrals[theme];
  const surfaces = [n.bg, n.surface1, n.surface2, n.overlay];

  it('all text colours pass 4.5:1 on every surface', () => {
    for (const s of surfaces) {
      for (const t of [n.text, n.textSecondary, n.textMuted]) {
        expect(ratio(t, s)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
      }
    }
  });
  it('control outlines pass 3:1 on the surfaces controls sit on', () => {
    for (const s of [n.bg, n.surface1, n.surface2]) {
      expect(ratio(n.borderStrong, s)).toBeGreaterThanOrEqual(WCAG_AA_UI);
    }
  });
  it('focus ring passes 3:1 on every surface', () => {
    for (const s of surfaces) expect(ratio(n.focus, s)).toBeGreaterThanOrEqual(WCAG_AA_UI);
  });
});

describe('status colours', () => {
  it('covers every order and payment state with an icon and both labels', () => {
    expect(STATUSES.length).toBe(9);
    for (const s of STATUSES) {
      expect(statuses[s].icon.length).toBeGreaterThan(0);
      expect(statuses[s].label.en.length).toBeGreaterThan(0);
      expect(statuses[s].label.ur.length).toBeGreaterThan(0);
    }
  });
  it.each(STATUSES.map((s) => [s]))('%s: text passes 4.5:1 on its badge in both themes', (name) => {
    const s = statuses[name];
    expect(ratio(s.light.fg, s.light.bg)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    expect(ratio(s.dark.fg, s.dark.bg)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
  });
  it('maps the states to the owner colours', () => {
    expect(statuses.placed.hue).toBe('blue');
    expect(statuses.accepted.hue).toBe('indigo');
    expect(statuses.preparing.hue).toBe('orange');
    expect(statuses.ready.hue).toBe('green');
    expect(statuses.outForDelivery.hue).toBe('cyan');
    expect(statuses.completed.hue).toBe('teal');
    expect(statuses.cancelled.hue).toBe('red');
    expect(statuses.pendingVerification.hue).toBe('yellow');
    expect(statuses.verified.hue).toBe('green');
  });
});

describe('module accents', () => {
  it('uses the owner module colours', () => {
    expect(moduleAccents.dashboard.accent).toBe(palette.indigo);
    expect(moduleAccents.orders.accent).toBe(palette.blue);
    expect(moduleAccents.inventory.accent).toBe(palette.teal);
    expect(moduleAccents.reports.accent).toBe(palette.purple);
    expect(moduleAccents.expenses.accent).toBe(palette.orange);
  });
  it.each(MODULES.map((m) => [m]))(
    '%s: icon ink passes 4.5:1 on its chip in both themes',
    (name) => {
      expect(ratio(moduleAccents[name].inkLight, accentChip('light', name))).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT,
      );
      expect(ratio(moduleAccents[name].inkDark, accentChip('dark', name))).toBeGreaterThanOrEqual(
        WCAG_AA_TEXT,
      );
    },
  );
});

describe('foundation', () => {
  it('spacing is on the 4px grid', () => {
    for (const s of spacing) expect(s % 4).toBe(0);
  });
  it('type scale is ascending and starts at 12', () => {
    expect(typeScale[0]).toBe(12);
    expect([...typeScale]).toEqual([...typeScale].sort((a, b) => a - b));
  });
  it('radius and breakpoints are as specified', () => {
    expect([radius.sm, radius.md, radius.lg, radius.xl]).toEqual([8, 12, 16, 24]);
    expect(breakpoints).toEqual({ sm: 640, lg: 1024, xl: 1280 });
  });
});

describe('motion', () => {
  it('defines the 21 required animations once each', () => {
    expect(animations).toHaveLength(21);
    expect(new Set(animations.map((a) => a.id)).size).toBe(21);
  });
  it('keeps ordinary interactions within 150 to 300 ms', () => {
    for (const a of animations.filter((x) => x.kind === 'interaction')) {
      const ms = durations[a.duration];
      expect({ id: a.id, ok: ms >= 150 && ms <= 300 }).toEqual({ id: a.id, ok: true });
    }
  });
  it('splash lasts 1.2 to 1.8 s and emphasis 450 to 800 ms', () => {
    for (const a of animations.filter((x) => x.kind === 'splash')) {
      expect(durations[a.duration]).toBeGreaterThanOrEqual(1200);
      expect(durations[a.duration]).toBeLessThanOrEqual(1800);
    }
    for (const a of animations.filter((x) => x.kind === 'emphasis')) {
      expect(durations[a.duration]).toBeGreaterThanOrEqual(450);
      expect(durations[a.duration]).toBeLessThanOrEqual(800);
    }
  });
  it('every animation says what reduced-motion users get', () => {
    for (const a of animations) expect(['fade', 'jump', 'off', 'static']).toContain(a.reduced);
  });
});

describe('generated files', () => {
  it.each(OUTPUTS.map((o) => [o.path.split('/').slice(-2).join('/'), o]))(
    '%s is deterministic and has no holes',
    (_n, out) => {
      const a = out.content();
      expect(out.content()).toBe(a);
      expect(a).not.toMatch(/undefined|NaN|\[object Object\]/);
      expect(a).toContain(OUTPUT_MARKER[out.path.endsWith('.json') ? 'json' : 'text']);
    },
  );

  const out = (suffix: string) => OUTPUTS.find((o) => o.path.endsWith(suffix))!.content();

  it('CSS exposes every intent, status and module variable', () => {
    const css = out('tokens.css');
    for (const i of INTENTS) {
      expect(css).toContain(`--cos-intent-${i}-bg:`);
      expect(css).toContain(`--cos-intent-${i}-fg:`);
    }
    expect(css).toContain('--cos-status-out-for-delivery-fg:');
    expect(css).toContain('--cos-status-pending-verification-bg:');
    for (const m of MODULES) expect(css).toContain(`--cos-module-${m}:`);
    expect(css).toContain("[data-intent='save'] {");
    expect(css).toContain("[data-gradient='brand'] {");
    expect(css).toContain("[data-status='outForDelivery'] {");
    expect(css).toContain("[data-module='orders'] {");
    expect(css).toContain(":root[data-theme='dark']");
    expect(css).toContain('prefers-color-scheme: dark');
  });

  it('Dart file declares every enum value and avoids reserved words', () => {
    const dart = out('cafe_tokens.dart');
    expect(dart).toContain('enum CafeIntent {');
    expect(dart).toContain('exportData');
    expect(dart).not.toMatch(/CafeIntent\.export[,:]/);
    for (const s of STATUSES) expect(dart).toContain(`CafeStatus.${s}:`);
    for (const m of MODULES) expect(dart).toContain(`CafeModule.${m}:`);
    expect((dart.match(/CafeAnimationSpec\(id:/g) ?? []).length).toBe(21);
  });

  it('Tailwind theme maps semantic colours to the CSS variables', () => {
    const tw = out('tailwind-theme.css');
    expect(tw).toContain('@theme inline');
    expect(tw).toContain('--color-surface: var(--cos-surface-1);');
    expect(tw).toContain('--color-intent-save: var(--cos-intent-save-bg);');
  });
});

const OUTPUT_MARKER = { json: '"palette"', text: 'GENERATED FILE' } as const;
