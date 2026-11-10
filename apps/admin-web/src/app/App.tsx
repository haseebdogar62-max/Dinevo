import { Link, RouterProvider, createBrowserRouter } from 'react-router';
import { Button, GlassCard, PreferencesProvider, useMessages } from '@dinevo/ui';
import { DesignSystemPage } from '../features/design-system/DesignSystemPage';
import { OverviewPage } from '../features/overview/OverviewPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { AppShell } from './AppShell';
import { shellMessages } from './messages';

function NotFoundPage() {
  const t = useMessages(shellMessages);
  return (
    <GlassCard className="mx-auto mt-16 max-w-md text-center">
      <p className="dv-gradient-text text-6xl font-extrabold">404</p>
      <p className="mt-2 text-ink-muted">{t.notFound}</p>
      <Button asChild className="mt-5">
        <Link to="/">{t.backHome}</Link>
      </Button>
    </GlassCard>
  );
}

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'design-system', element: <DesignSystemPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export function App() {
  return (
    <PreferencesProvider>
      <RouterProvider router={router} />
    </PreferencesProvider>
  );
}
