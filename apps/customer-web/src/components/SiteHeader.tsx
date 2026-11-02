'use client';

import { LogOut, UserRound } from 'lucide-react';
import {
  Button,
  CafeOSLogo,
  LanguageToggle,
  Menu,
  ThemeToggle,
  useTheme,
} from '@cafeos/design-system';
import { bff, useT } from '@cafeos/web-core/client';
import { useAppT } from '@/messages';

/** Top bar for the public site and the account area. `signedIn` comes from the server (cookie presence). */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  const at = useAppT();
  const { Link } = useTheme();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex min-h-[68px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="CafeOS" className="no-underline">
          <CafeOSLogo />
        </Link>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
          {signedIn ? (
            <Menu
              triggerLabel={t('common.accountMenu')}
              trigger={
                <span
                  className="grid size-10 place-items-center rounded-full bg-intent-dashboard text-intent-dashboard-fg"
                  aria-hidden="true"
                >
                  <UserRound size={20} />
                </span>
              }
              items={[
                {
                  key: 'account',
                  label: at('nav.myAccount'),
                  icon: <UserRound size={18} />,
                  onSelect: () => window.location.assign('/account'),
                },
                {
                  key: 'out',
                  label: t('common.signOut'),
                  icon: <LogOut size={18} />,
                  onSelect: async () => {
                    await bff.logout().catch(() => undefined);
                    window.location.assign('/');
                  },
                },
              ]}
            />
          ) : (
            <span className="hidden items-center gap-2 sm:flex">
              <Button intent="dashboard" href="/login">
                {at('nav.signIn')}
              </Button>
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
