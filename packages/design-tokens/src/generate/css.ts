import {
  accentChip,
  gradients,
  intents,
  moduleAccents,
  neutrals,
  palette,
  statuses,
} from '../colors';
import type { ThemeName } from '../colors';
import {
  durations,
  easings,
  fonts,
  radius,
  shadows,
  spacing,
  typeScale,
  breakpoints,
  touchTarget,
} from '../foundation';
import { GENERATED_NOTICE, cssShadow, kebab } from './util';

const entries = <T extends object>(o: T) => Object.entries(o) as Array<[string, never]>;

function themeVars(theme: ThemeName): string[] {
  const n = neutrals[theme];
  const lines: string[] = [
    `--cos-bg: ${n.bg};`,
    `--cos-surface-1: ${n.surface1};`,
    `--cos-surface-2: ${n.surface2};`,
    `--cos-overlay: ${n.overlay};`,
    `--cos-text: ${n.text};`,
    `--cos-text-2: ${n.textSecondary};`,
    `--cos-text-muted: ${n.textMuted};`,
    `--cos-border: ${n.border};`,
    `--cos-border-strong: ${n.borderStrong};`,
    `--cos-focus: ${n.focus};`,
    `--cos-scrim: ${n.scrim};`,
    `--cos-shimmer: ${n.shimmer};`,
    `--cos-glass: ${n.glass};`,
  ];
  const rgb = theme === 'light' ? '17 24 39' : '0 0 0';
  shadows[theme].forEach((s, i) => lines.push(`--cos-shadow-${i + 1}: ${cssShadow(s, rgb)};`));
  for (const [name, s] of entries(statuses)) {
    const v = (s as (typeof statuses)['placed'])[theme];
    lines.push(
      `--cos-status-${kebab(name)}-fg: ${v.fg};`,
      `--cos-status-${kebab(name)}-bg: ${v.bg};`,
    );
  }
  for (const [name, m] of entries(moduleAccents)) {
    const mod = m as (typeof moduleAccents)['dashboard'];
    lines.push(
      `--cos-module-${name}-ink: ${theme === 'light' ? mod.inkLight : mod.inkDark};`,
      `--cos-module-${name}-chip: ${accentChip(theme, name as keyof typeof moduleAccents)};`,
    );
  }
  lines.push(`color-scheme: ${theme};`);
  return lines;
}

const indent = (lines: string[], n = 2) => lines.map((l) => `${' '.repeat(n)}${l}`).join('\n');

/** Attribute selectors so components never hard-code a colour name: data-intent, data-gradient, data-status, data-module. */
function attributeRules(): string {
  const blocks: string[] = [];
  for (const name of Object.keys(intents)) {
    blocks.push(
      `[data-intent='${name}'] {\n  --intent-bg: var(--cos-intent-${name}-bg);\n  --intent-hover: var(--cos-intent-${name}-hover);\n  --intent-active: var(--cos-intent-${name}-active);\n  --intent-fg: var(--cos-intent-${name}-fg);\n}`,
    );
  }
  for (const name of Object.keys(gradients)) {
    blocks.push(
      `[data-gradient='${name}'] {\n  --gradient-bg: var(--cos-grad-${name}-btn);\n  --gradient-decor: var(--cos-grad-${name});\n  --gradient-fg: var(--cos-grad-${name}-fg);\n}`,
    );
  }
  for (const name of Object.keys(statuses)) {
    const k = kebab(name);
    blocks.push(
      `[data-status='${name}'] {\n  --status-fg: var(--cos-status-${k}-fg);\n  --status-bg: var(--cos-status-${k}-bg);\n}`,
    );
  }
  for (const name of Object.keys(moduleAccents)) {
    blocks.push(
      `[data-module='${name}'] {\n  --module-accent: var(--cos-module-${name});\n  --module-ink: var(--cos-module-${name}-ink);\n  --module-chip: var(--cos-module-${name}-chip);\n}`,
    );
  }
  return blocks.join('\n\n');
}

export function generateCss(): string {
  const stat: string[] = [];
  for (const [name, hex] of entries(palette)) stat.push(`--cos-${name}: ${hex};`);
  for (const [name, c] of entries(intents)) {
    const i = c as (typeof intents)['save'];
    stat.push(
      `--cos-intent-${name}-bg: ${i.fill};`,
      `--cos-intent-${name}-hover: ${i.fillHover};`,
      `--cos-intent-${name}-active: ${i.fillPressed};`,
      `--cos-intent-${name}-fg: ${i.label};`,
    );
  }
  for (const [name, g] of entries(gradients)) {
    const gr = g as (typeof gradients)['brand'];
    stat.push(
      `--cos-grad-${name}: linear-gradient(${gr.angle}deg, ${gr.decorative[0]}, ${gr.decorative[1]});`,
      `--cos-grad-${name}-btn: linear-gradient(${gr.angle}deg, ${gr.button[0]}, ${gr.button[1]});`,
      `--cos-grad-${name}-fg: ${gr.buttonLabel};`,
    );
  }
  for (const [name, m] of entries(moduleAccents)) {
    stat.push(`--cos-module-${name}: ${(m as (typeof moduleAccents)['dashboard']).accent};`);
  }
  stat.push(
    `--cos-font-latin: ${fonts.latin}, ${fonts.fallbackLatin};`,
    `--cos-font-urdu: ${fonts.latin}, ${fonts.urdu}, ${fonts.fallbackUrdu};`,
    `--cos-font-mono: ${fonts.mono};`,
    `--cos-font-body: var(--cos-font-latin);`,
    `--cos-line-height: 1.5;`,
  );
  typeScale.forEach((px) => stat.push(`--cos-text-${px}: ${px / 16}rem;`));
  spacing.forEach((px) => stat.push(`--cos-space-${px}: ${px / 16}rem;`));
  for (const [name, px] of entries(radius)) stat.push(`--cos-radius-${name}: ${px as number}px;`);
  stat.push(`--cos-touch-target: ${touchTarget.webPx}px;`);
  for (const [name, ms] of entries(durations))
    stat.push(`--cos-dur-${kebab(name)}: ${ms as number}ms;`);
  for (const [name, c] of entries(easings)) {
    stat.push(`--cos-ease-${name}: cubic-bezier(${(c as readonly number[]).join(', ')});`);
  }

  const light = themeVars('light');
  const dark = themeVars('dark');

  return `/* ${GENERATED_NOTICE} */

:root {
${indent(stat)}
}

:root,
:root[data-theme='light'] {
${indent(light)}
}

:root[data-theme='dark'] {
${indent(dark)}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
${indent(dark, 4)}
  }
}

${attributeRules()}

/* Urdu: Nastaliq needs generous line height and its own font. */
:root:lang(ur),
[dir='rtl'] {
  --cos-font-body: var(--cos-font-urdu);
  --cos-line-height: ${1.9};
}

/* Breakpoints (documentation only; CSS custom properties cannot be used in media queries):
   mobile < ${breakpoints.sm}px, tablet ${breakpoints.sm}-${breakpoints.lg - 1}px, desktop >= ${breakpoints.lg}px */
`;
}

export function generateTailwindTheme(): string {
  const lines: string[] = [];
  for (const name of Object.keys(palette)) lines.push(`--color-cos-${name}: var(--cos-${name});`);
  const semantic: Array<[string, string]> = [
    ['canvas', 'bg'],
    ['surface', 'surface-1'],
    ['surface-2', 'surface-2'],
    ['overlay', 'overlay'],
    ['fg', 'text'],
    ['fg-2', 'text-2'],
    ['fg-muted', 'text-muted'],
    ['line', 'border'],
    ['line-strong', 'border-strong'],
    ['focus', 'focus'],
  ];
  for (const [tw, v] of semantic) lines.push(`--color-${tw}: var(--cos-${v});`);
  for (const name of Object.keys(intents)) {
    lines.push(
      `--color-intent-${name}: var(--cos-intent-${name}-bg);`,
      `--color-intent-${name}-fg: var(--cos-intent-${name}-fg);`,
    );
  }
  for (const name of Object.keys(statuses)) {
    lines.push(
      `--color-status-${kebab(name)}: var(--cos-status-${kebab(name)}-fg);`,
      `--color-status-${kebab(name)}-bg: var(--cos-status-${kebab(name)}-bg);`,
    );
  }
  for (const name of Object.keys(moduleAccents))
    lines.push(`--color-module-${name}: var(--cos-module-${name});`);
  lines.push(`--font-sans: var(--cos-font-body);`, `--font-mono: var(--cos-font-mono);`);
  for (const [name] of entries(radius)) lines.push(`--radius-${name}: var(--cos-radius-${name});`);
  [1, 2, 3].forEach((i) => lines.push(`--shadow-cos-${i}: var(--cos-shadow-${i});`));
  for (const name of Object.keys(easings))
    lines.push(`--ease-cos-${name}: var(--cos-ease-${name});`);

  return `/* ${GENERATED_NOTICE} */

@theme inline {
  --breakpoint-*: initial;
  --breakpoint-sm: ${breakpoints.sm}px;
  --breakpoint-lg: ${breakpoints.lg}px;
  --breakpoint-xl: ${breakpoints.xl}px;
${indent(lines)}
}
`;
}
