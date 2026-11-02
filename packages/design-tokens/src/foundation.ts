/** Type, shape, spacing and motion tokens. */

export const fonts = {
  latin: "'Plus Jakarta Sans'",
  urdu: "'Noto Nastaliq Urdu'",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
  fallbackLatin: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  fallbackUrdu: "'Noto Naskh Arabic', 'Segoe UI', Tahoma, serif",
} as const;

export const typeScale = [12, 14, 16, 18, 20, 24, 30, 36, 48] as const;
export const fontWeights = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
  extrabold: 800,
} as const;
export const lineHeights = { latin: 1.5, tight: 1.25, urdu: 1.9 } as const;

/** 4 px grid. */
export const spacing = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80] as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 9999 } as const;
export const breakpoints = { sm: 640, lg: 1024, xl: 1280 } as const;
export const touchTarget = { webPx: 44, mobileDp: 48 } as const;

export interface ShadowLevel {
  y: number;
  blur: number;
  spread: number;
  opacity: number;
}

/** Three elevation levels. Dark theme relies more on lighter surface tints, so its shadows are tighter. */
export const shadows = {
  light: [
    { y: 1, blur: 3, spread: 0, opacity: 0.1 },
    { y: 6, blur: 16, spread: -4, opacity: 0.14 },
    { y: 18, blur: 40, spread: -10, opacity: 0.22 },
  ],
  dark: [
    { y: 1, blur: 2, spread: 0, opacity: 0.5 },
    { y: 6, blur: 14, spread: -4, opacity: 0.55 },
    { y: 18, blur: 36, spread: -8, opacity: 0.65 },
  ],
} as const satisfies Record<string, readonly ShadowLevel[]>;

export const durations = {
  instant: 100,
  fast: 150,
  base: 220,
  slow: 300,
  emphasized: 450,
  emphasizedLong: 800,
  splash: 1500,
  /** Replacement for every transform animation when the user asks for reduced motion. */
  reduced: 100,
} as const;
export type DurationName = keyof typeof durations;

export const easings = {
  /** Entering the screen. */
  decelerate: [0, 0, 0.2, 1],
  /** Leaving the screen. */
  accelerate: [0.4, 0, 1, 1],
  /** Moving between two on-screen positions. */
  standard: [0.4, 0, 0.2, 1],
  emphasized: [0.2, 0, 0, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type EasingName = keyof typeof easings;

export type ReducedMotion = 'fade' | 'jump' | 'off' | 'static';

export interface AnimationSpec {
  id: string;
  description: string;
  duration: DurationName;
  easing: EasingName;
  /** What users who asked for reduced motion get instead. */
  reduced: ReducedMotion;
  /** Group: interactions stay within 150 to 300 ms; the rest are explicitly longer. */
  kind: 'interaction' | 'emphasis' | 'splash' | 'ambient';
}

/** The 21 required animations (owner requirement). Each exists on web and in Flutter. */
export const animations: readonly AnimationSpec[] = [
  {
    id: 'splash',
    description: 'Animated logo splash',
    duration: 'splash',
    easing: 'emphasized',
    reduced: 'fade',
    kind: 'splash',
  },
  {
    id: 'welcome',
    description: 'Welcome screen entrance',
    duration: 'splash',
    easing: 'decelerate',
    reduced: 'fade',
    kind: 'splash',
  },
  {
    id: 'page-transition',
    description: 'Route change',
    duration: 'slow',
    easing: 'standard',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'fade-slide-in',
    description: 'Content fades and slides in',
    duration: 'base',
    easing: 'decelerate',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'button-hover-press',
    description: 'Button hover lift and press scale',
    duration: 'fast',
    easing: 'standard',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'ripple',
    description: 'Touch ripple on mobile',
    duration: 'fast',
    easing: 'standard',
    reduced: 'off',
    kind: 'interaction',
  },
  {
    id: 'card-hover',
    description: 'Card lift on hover',
    duration: 'base',
    easing: 'standard',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'sidebar',
    description: 'Sidebar collapse and active indicator',
    duration: 'slow',
    easing: 'standard',
    reduced: 'jump',
    kind: 'interaction',
  },
  {
    id: 'dropdown',
    description: 'Dropdown open and close',
    duration: 'base',
    easing: 'decelerate',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'modal',
    description: 'Modal open and close',
    duration: 'slow',
    easing: 'decelerate',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'chart',
    description: 'Chart draw-in',
    duration: 'emphasized',
    easing: 'decelerate',
    reduced: 'static',
    kind: 'emphasis',
  },
  {
    id: 'progress',
    description: 'Progress bar fill',
    duration: 'emphasized',
    easing: 'standard',
    reduced: 'jump',
    kind: 'emphasis',
  },
  {
    id: 'loader',
    description: 'Spinner and loading indicators',
    duration: 'emphasizedLong',
    easing: 'standard',
    reduced: 'static',
    kind: 'ambient',
  },
  {
    id: 'skeleton-shimmer',
    description: 'Skeleton shimmer',
    duration: 'emphasizedLong',
    easing: 'standard',
    reduced: 'static',
    kind: 'ambient',
  },
  {
    id: 'notification',
    description: 'Notification centre item arrival',
    duration: 'base',
    easing: 'decelerate',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'toast',
    description: 'Toast enter and exit',
    duration: 'base',
    easing: 'decelerate',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'success-check',
    description: 'Success checkmark draw',
    duration: 'emphasized',
    easing: 'emphasized',
    reduced: 'static',
    kind: 'emphasis',
  },
  {
    id: 'order-status',
    description: 'Order status transition',
    duration: 'emphasized',
    easing: 'standard',
    reduced: 'fade',
    kind: 'emphasis',
  },
  {
    id: 'cart-item',
    description: 'Cart item add and remove',
    duration: 'base',
    easing: 'standard',
    reduced: 'fade',
    kind: 'interaction',
  },
  {
    id: 'add-to-cart',
    description: 'Add-to-cart feedback',
    duration: 'emphasized',
    easing: 'emphasized',
    reduced: 'fade',
    kind: 'emphasis',
  },
  {
    id: 'count-up',
    description: 'Dashboard number count-up',
    duration: 'emphasized',
    easing: 'decelerate',
    reduced: 'jump',
    kind: 'emphasis',
  },
];
