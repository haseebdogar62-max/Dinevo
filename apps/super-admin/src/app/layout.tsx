import './globals.css';
import '@cafeos/design-tokens/tokens.css';
import '@cafeos/design-system/fonts';
import '@cafeos/design-system/styles.css';
import '@cafeos/web-core/styles.css';
import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { LOCALE_COOKIE, THEME_COOKIE } from '@cafeos/design-system';
import { WebProviders } from '@cafeos/web-core/client';

export const metadata: Metadata = {
  title: { default: 'CafeOS Platform', template: '%s · CafeOS Platform' },
  description: 'CafeOS platform administration.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const theme = jar.get(THEME_COOKIE)?.value;
  const locale = jar.get(LOCALE_COOKIE)?.value === 'ur' ? 'ur' : 'en';
  const initialTheme = theme === 'light' || theme === 'dark' ? theme : 'system';
  return (
    <html
      lang={locale}
      dir={locale === 'ur' ? 'rtl' : 'ltr'}
      data-theme={initialTheme === 'system' ? undefined : initialTheme}
      suppressHydrationWarning
    >
      <body>
        <WebProviders initialTheme={initialTheme} initialLocale={locale}>
          {children}
        </WebProviders>
      </body>
    </html>
  );
}
