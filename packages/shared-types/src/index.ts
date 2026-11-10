/** Languages supported by every Dinevo application. */
export const locales = ['en', 'ur'] as const;
export type Locale = (typeof locales)[number];

export type Direction = 'ltr' | 'rtl';
export const directionOf: Record<Locale, Direction> = { en: 'ltr', ur: 'rtl' };

export const themeModes = ['light', 'dark', 'system'] as const;
export type ThemeMode = (typeof themeModes)[number];
export type ResolvedTheme = Exclude<ThemeMode, 'system'>;

/** "system" follows the operating system's reduced-motion setting. */
export const motionModes = ['system', 'reduced', 'full'] as const;
export type MotionMode = (typeof motionModes)[number];

export interface UiPreferences {
  locale: Locale;
  theme: ThemeMode;
  motion: MotionMode;
  sidebarCollapsed: boolean;
}

export const defaultUiPreferences: UiPreferences = {
  locale: 'en',
  theme: 'system',
  motion: 'system',
  sidebarCollapsed: false,
};
