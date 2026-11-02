import { mix } from './contrast';

/** Brand palette as given by the owner. Vivid shades are for icons, accents, borders, charts and glows. */
export const palette = {
  purple: '#6C4CF1',
  violet: '#8B5CF6',
  pink: '#EC4899',
  blue: '#2563EB',
  cyan: '#06B6D4',
  teal: '#0D9488',
  green: '#16A34A',
  orange: '#F97316',
  yellow: '#EAB308',
  red: '#EF4444',
  indigo: '#4F46E5', // added: "Dashboard" needs it
  grey: '#64748B', // added: "Cancel" needs it
  dark: '#111827',
  light: '#F8FAFC',
} as const;

export type PaletteName = keyof typeof palette;

/** Pure white, the reference for white-label contrast measurements. */
export const WHITE = '#FFFFFF';
const INK = palette.dark;

/**
 * Every button has an intent. The Button component has no default, so a button without a
 * meaning cannot be built. Fills that carry small labels are deepened where the vivid hue
 * fails 4.5:1 with white; Cyan, Orange and Yellow keep the vivid fill with a dark label.
 */
export const INTENTS = [
  'save',
  'confirm',
  'add',
  'edit',
  'delete',
  'print',
  'search',
  'export',
  'cancel',
  'dashboard',
  'accept',
  'reject',
  'warning',
] as const;
export type Intent = (typeof INTENTS)[number];

export interface IntentColors {
  /** Base colour name from the palette this intent is built on. */
  hue: PaletteName;
  fill: string;
  fillHover: string;
  fillPressed: string;
  label: string;
}

function intent(hue: PaletteName, fill: string, label: string): IntentColors {
  // White labels get darker fills on hover/press; dark labels get lighter fills. Either way contrast rises.
  const toward = label === WHITE ? '#000000' : WHITE;
  return {
    hue,
    fill,
    fillHover: mix(fill, toward, 0.08),
    fillPressed: mix(fill, toward, 0.16),
    label,
  };
}

const GREEN_FILL = '#12863D';
const RED_FILL = '#E71414';

export const intents: Readonly<Record<Intent, IntentColors>> = {
  save: intent('green', GREEN_FILL, WHITE),
  confirm: intent('green', GREEN_FILL, WHITE),
  add: intent('blue', palette.blue, WHITE),
  edit: intent('orange', palette.orange, INK),
  delete: intent('red', RED_FILL, WHITE),
  print: intent('purple', palette.purple, WHITE),
  search: intent('cyan', palette.cyan, INK),
  export: intent('teal', '#0B8177', WHITE),
  cancel: intent('grey', palette.grey, WHITE),
  dashboard: intent('indigo', palette.indigo, WHITE),
  accept: intent('green', GREEN_FILL, WHITE),
  reject: intent('red', RED_FILL, WHITE),
  warning: intent('yellow', palette.yellow, INK),
};

export const GRADIENT_NAMES = ['brand', 'ocean', 'sunset', 'royal'] as const;
export type GradientName = (typeof GRADIENT_NAMES)[number];

export interface GradientDef {
  /** Vivid stops: only behind large text (3:1) or with a dark overlay. */
  decorative: readonly [string, string];
  /** Stops safe behind small button labels. */
  button: readonly [string, string];
  buttonLabel: string;
  angle: number;
}

export const gradients: Readonly<Record<GradientName, GradientDef>> = {
  brand: {
    decorative: [palette.purple, palette.pink],
    button: [palette.purple, '#DD1779'],
    buttonLabel: WHITE,
    angle: 135,
  },
  ocean: {
    decorative: [palette.blue, palette.teal],
    button: [palette.blue, '#0B8177'],
    buttonLabel: WHITE,
    angle: 135,
  },
  sunset: {
    decorative: [palette.orange, palette.red],
    button: [palette.orange, palette.red],
    buttonLabel: INK,
    angle: 135,
  },
  royal: {
    decorative: [palette.purple, palette.blue],
    button: [palette.purple, palette.blue],
    buttonLabel: WHITE,
    angle: 135,
  },
};

export type ThemeName = 'light' | 'dark';

export interface Neutrals {
  bg: string;
  surface1: string;
  surface2: string;
  overlay: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  /** Decorative dividers. Not relied on to identify a control. */
  border: string;
  /** Input and control outlines: 3:1 against the surface (WCAG 1.4.11). */
  borderStrong: string;
  focus: string;
  scrim: string;
  /** Colour of a skeleton shimmer highlight. */
  shimmer: string;
  /** Page-level glass tint. Only used over gradients, always with a solid fallback. */
  glass: string;
}

export const neutrals: Readonly<Record<ThemeName, Neutrals>> = {
  light: {
    bg: palette.light,
    surface1: '#FFFFFF',
    surface2: '#F1F5F9',
    overlay: '#FFFFFF',
    text: palette.dark,
    textSecondary: '#475569',
    textMuted: '#586579',
    border: '#E2E8F0',
    borderStrong: '#7C8AA0',
    focus: palette.indigo,
    scrim: 'rgba(17, 24, 39, 0.5)',
    shimmer: 'rgba(255, 255, 255, 0.7)',
    glass: 'rgba(255, 255, 255, 0.16)',
  },
  dark: {
    bg: palette.dark,
    surface1: '#182033',
    surface2: '#1F2A44',
    overlay: '#273452',
    text: palette.light,
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    border: '#2F3B57',
    borderStrong: '#7684A0',
    focus: '#A5B4FC',
    scrim: 'rgba(0, 0, 0, 0.62)',
    shimmer: 'rgba(255, 255, 255, 0.08)',
    glass: 'rgba(255, 255, 255, 0.08)',
  },
};

/** Order and payment states. Always shown with an icon and a text label, never colour alone. */
export const STATUSES = [
  'placed',
  'accepted',
  'preparing',
  'ready',
  'outForDelivery',
  'completed',
  'cancelled',
  'pendingVerification',
  'verified',
] as const;
export type StatusName = (typeof STATUSES)[number];

export interface StatusColors {
  hue: PaletteName;
  /** Icon name from the shared icon set (Lucide naming). */
  icon: string;
  label: { en: string; ur: string };
  light: { fg: string; bg: string };
  dark: { fg: string; bg: string };
}

function tint(theme: ThemeName, hue: PaletteName): string {
  return theme === 'light'
    ? mix('#FFFFFF', palette[hue], 0.12)
    : mix(neutrals.dark.surface1, palette[hue], 0.22);
}

function status(
  hue: PaletteName,
  icon: string,
  en: string,
  ur: string,
  lightFg: string,
  darkFg: string,
): StatusColors {
  return {
    hue,
    icon,
    label: { en, ur },
    light: { fg: lightFg, bg: tint('light', hue) },
    dark: { fg: darkFg, bg: tint('dark', hue) },
  };
}

export const statuses: Readonly<Record<StatusName, StatusColors>> = {
  placed: status('blue', 'receipt', 'Placed', 'موصول', '#235DDD', '#769DF2'),
  accepted: status('indigo', 'circle-check', 'Accepted', 'منظور', '#4F46E5', '#948EEF'),
  preparing: status('orange', 'chef-hat', 'Preparing', 'تیاری میں', '#A94E0F', '#FA8737'),
  ready: status('green', 'package-check', 'Ready', 'تیار', '#107937', '#4EB975'),
  outForDelivery: status('cyan', 'bike', 'Out for delivery', 'ڈیلیوری پر', '#047488', '#1ABCD7'),
  completed: status('teal', 'badge-check', 'Completed', 'مکمل', '#0A756B', '#53B3AB'),
  cancelled: status('red', 'circle-x', 'Cancelled', 'منسوخ', '#BD3636', '#F47A7A'),
  pendingVerification: status(
    'yellow',
    'hourglass',
    'Pending verification',
    'تصدیق باقی',
    '#886805',
    '#EAB308',
  ),
  verified: status('green', 'shield-check', 'Verified', 'تصدیق شدہ', '#107937', '#4EB975'),
};

export const MODULES = [
  'dashboard',
  'orders',
  'inventory',
  'reports',
  'expenses',
  'menu',
  'customers',
  'staff',
  'delivery',
  'pos',
  'kitchen',
  'tables',
  'settings',
] as const;
export type ModuleName = (typeof MODULES)[number];

export interface ModuleAccent {
  /** Vivid colour: indicator bars, chart series, glows. Always accompanied by a text label. */
  accent: string;
  /** Icon colour on the tinted chip, AA against the chip in each theme. */
  inkLight: string;
  inkDark: string;
}

export const moduleAccents: Readonly<Record<ModuleName, ModuleAccent>> = {
  dashboard: { accent: palette.indigo, inkLight: '#4F46E5', inkDark: '#948EEF' },
  orders: { accent: palette.blue, inkLight: '#235DDD', inkDark: '#769DF2' },
  inventory: { accent: palette.teal, inkLight: '#0A756B', inkDark: '#53B3AB' },
  reports: { accent: palette.purple, inkLight: '#6849E7', inkDark: '#A28EF6' },
  expenses: { accent: palette.orange, inkLight: '#A94E0F', inkDark: '#FA8737' },
  menu: { accent: palette.pink, inkLight: '#B33774', inkDark: '#F178B4' },
  customers: { accent: palette.cyan, inkLight: '#047488', inkDark: '#1ABCD7' },
  staff: { accent: palette.violet, inkLight: '#754DCF', inkDark: '#AF8FF9' },
  delivery: { accent: palette.green, inkLight: '#107937', inkDark: '#4EB975' },
  pos: { accent: palette.yellow, inkLight: '#886805', inkDark: '#EAB308' },
  kitchen: { accent: palette.red, inkLight: '#BD3636', inkDark: '#F47A7A' },
  tables: { accent: '#14B8A6', inkLight: '#0D766A', inkDark: '#2CBFAF' },
  settings: { accent: palette.grey, inkLight: '#5A687D', inkDark: '#96A0B0' },
};

/** Tint behind a module icon chip. */
export function accentChip(theme: ThemeName, module: ModuleName): string {
  const base = theme === 'light' ? '#FFFFFF' : neutrals.dark.surface1;
  return mix(base, moduleAccents[module].accent, theme === 'light' ? 0.12 : 0.22);
}
