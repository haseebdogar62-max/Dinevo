import { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Link, RouterProvider, createBrowserRouter } from 'react-router';
import type { DinevoClient } from '@dinevo/backend-client';
import { Button, GlassCard, PreferencesProvider, Toaster, useMessages } from '@dinevo/ui';
import { BackendProvider, getDefaultClient } from '../lib/backend';
import { createQueryClient } from '../lib/queryClient';
import { AuthProvider } from '../features/auth/AuthProvider';
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  SignInPage,
  SignUpPage,
} from '../features/auth/AuthPages';
import { RequireAuth } from '../features/auth/RequireAuth';
import { OverviewPage } from '../features/overview/OverviewPage';
import { OnboardingPage } from '../features/restaurants/OnboardingPage';
import { RestaurantGate } from '../features/restaurants/RestaurantContext';
import { BackendSetupPage } from '../features/setup/BackendSetupPage';
import { AppShell } from './AppShell';
import { shellMessages } from './messages';

function NotFoundPage() {
  const t = useMessages(shellMessages);
  return (
    <GlassCard className="mx-auto mt-16 max-w-md text-center">
      <p className="dv-brand-text text-6xl font-extrabold">404</p>
      <p className="mt-2 text-ink-muted">{t.notFound}</p>
      <Button asChild className="mt-5">
        <Link to="/">{t.backHome}</Link>
      </Button>
    </GlassCard>
  );
}

const router = createBrowserRouter([
  { path: '/login', element: <SignInPage /> },
  { path: '/signup', element: <SignUpPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    path: '/onboarding',
    element: (
      <RequireAuth>
        <OnboardingPage />
      </RequireAuth>
    ),
  },
  {
    element: (
      <RequireAuth>
        <RestaurantGate>
          <AppShell />
        </RestaurantGate>
      </RequireAuth>
    ),
    children: [
      { index: true, element: <OverviewPage /> },
      // Loaded on first visit to keep the first download small.
      {
        path: 'menu',
        lazy: () => import('../features/menu/MenuPage').then((m) => ({ Component: m.MenuPage })),
      },
      {
        path: 'design-system',
        lazy: () =>
          import('../features/design-system/DesignSystemPage').then((m) => ({
            Component: m.DesignSystemPage,
          })),
      },
      {
        path: 'settings',
        lazy: () =>
          import('../features/settings/SettingsPage').then((m) => ({ Component: m.SettingsPage })),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

function Providers({ client }: { client: DinevoClient }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <BackendProvider client={client}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    </BackendProvider>
  );
}

export function App({ client = getDefaultClient() }: { client?: DinevoClient | null }) {
  return (
    <PreferencesProvider>
      {client ? <Providers client={client} /> : <BackendSetupPage />}
      <Toaster />
    </PreferencesProvider>
  );
}
