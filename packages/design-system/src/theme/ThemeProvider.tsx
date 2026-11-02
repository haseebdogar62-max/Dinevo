'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type ComponentType,
  type ReactNode,
} from 'react';
import { dsStrings, type DsStrings, type Locale } from '../lib/strings';

export type ThemeChoice = 'light' | 'dark' | 'system';
import { LOCALE_COOKIE, THEME_COOKIE } from '../lib/constants';

export type LinkComponent = ComponentType<
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
>;

interface ThemeContextValue {
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
  locale: Locale;
  setLocale: (l: Locale) => void;
  dir: 'ltr' | 'rtl';
  t: DsStrings;
  Link: LinkComponent;
}

// eslint-disable-next-line jsx-a11y/anchor-has-content -- content arrives through props.children
const DefaultLink: LinkComponent = (props) => <a {...props} />;
const ThemeContext = createContext<ThemeContextValue | null>(null);

function writeCookie(name: string, value: string): void {
  // Non-sensitive display preference; readable by the server to render the right lang/dir/theme first time.
  document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: ThemeChoice;
  initialLocale?: Locale;
  /** Inject the framework link (next/link) so navigation stays client-side. */
  linkComponent?: LinkComponent;
  /** Also write `data-theme`, `lang` and `dir` on <html>. Turn off for isolated previews. */
  manageDocument?: boolean;
}

export function ThemeProvider({
  children,
  initialTheme = 'system',
  initialLocale = 'en',
  linkComponent = DefaultLink,
  manageDocument = true,
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemeChoice>(initialTheme);
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const dir = locale === 'ur' ? 'rtl' : 'ltr';

  useEffect(() => {
    if (!manageDocument) return;
    const el = document.documentElement;
    if (theme === 'system') el.removeAttribute('data-theme');
    else el.setAttribute('data-theme', theme);
    el.setAttribute('lang', locale);
    el.setAttribute('dir', dir);
  }, [theme, locale, dir, manageDocument]);

  const setTheme = useCallback((t: ThemeChoice) => {
    setThemeState(t);
    writeCookie(THEME_COOKIE, t);
  }, []);
  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    writeCookie(LOCALE_COOKIE, l);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, locale, setLocale, dir, t: dsStrings[locale], Link: linkComponent }),
    [theme, setTheme, locale, setLocale, dir, linkComponent],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

const FALLBACK: ThemeContextValue = {
  theme: 'system',
  setTheme: () => undefined,
  locale: 'en',
  setLocale: () => undefined,
  dir: 'ltr',
  t: dsStrings.en,
  Link: DefaultLink,
};

/** Components work without a provider (English, system theme) so they are easy to test in isolation. */
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext) ?? FALLBACK;
}
