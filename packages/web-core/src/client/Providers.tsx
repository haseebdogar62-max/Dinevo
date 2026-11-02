'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  ThemeProvider,
  ToastProvider,
  type Locale,
  type LinkComponent,
  type ThemeChoice,
} from '@cafeos/design-system';
import { SessionProvider } from './session';
import { StepUpProvider } from './StepUp';

const NextLink: LinkComponent = ({ href, ...rest }) => <Link href={href} {...rest} />;

/** Theme, language/direction, toasts and client-side links. Wrap every page in this (it is safe on public pages). */
export function WebProviders({
  children,
  initialTheme,
  initialLocale,
}: {
  children: ReactNode;
  initialTheme: ThemeChoice;
  initialLocale: Locale;
}) {
  return (
    <ThemeProvider
      initialTheme={initialTheme}
      initialLocale={initialLocale}
      linkComponent={NextLink}
    >
      <ToastProvider>{children}</ToastProvider>
    </ThemeProvider>
  );
}

/** Adds the signed-in session and the "confirm your password" dialog. Only for pages behind sign-in. */
export function AuthedProviders({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <StepUpProvider>{children}</StepUpProvider>
    </SessionProvider>
  );
}
