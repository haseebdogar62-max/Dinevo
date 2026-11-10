import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { directionOf, type ResolvedTheme } from '@dinevo/shared-types';
import { usePreferences } from './preferences';
import { useMediaQuery } from './useMediaQuery';

export function useResolvedTheme(): ResolvedTheme {
  const theme = usePreferences((state) => state.theme);
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  if (theme === 'system') return systemDark ? 'dark' : 'light';
  return theme;
}

const reducedMotionFor = { system: 'user', reduced: 'always', full: 'never' } as const;

/** Applies theme, language, text direction and motion settings to the whole document. */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const locale = usePreferences((state) => state.locale);
  const motion = usePreferences((state) => state.motion);
  const resolvedTheme = useResolvedTheme();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.dataset.motion = motion;
    root.lang = locale;
    root.dir = directionOf[locale];
  }, [resolvedTheme, motion, locale]);

  return <MotionConfig reducedMotion={reducedMotionFor[motion]}>{children}</MotionConfig>;
}
