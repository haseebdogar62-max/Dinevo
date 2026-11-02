'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, type ReactNode } from 'react';
import { LayoutDashboard, LogOut, ScrollText, Store, UserRound } from 'lucide-react';
import {
  AppShell,
  CafeOSLogo,
  CafeOSMark,
  LanguageToggle,
  Menu,
  PageLoader,
  PageTransition,
  ThemeToggle,
  type MenuItemDef,
  type NavItem,
} from '@cafeos/design-system';
import { usePlatformRoleLabel, useSession, useT } from '@cafeos/web-core/client';
import { useAppT } from '@/messages';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

export function SuperShell({ children }: { children: ReactNode }) {
  const t = useT();
  const at = useAppT();
  const pathname = usePathname();
  const router = useRouter();
  const platformLabel = usePlatformRoleLabel();
  const { status, me, can, signOut } = useSession();

  useEffect(() => {
    if (status === 'signedOut')
      window.location.assign(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, pathname]);

  const items = useMemo<NavItem[]>(() => {
    const all: Array<NavItem & { need?: string }> = [
      {
        key: 'dashboard',
        label: at('nav.dashboard'),
        icon: <LayoutDashboard size={20} />,
        href: '/',
        module: 'dashboard',
        need: 'platform:tenants_read',
      },
      {
        key: 'tenants',
        label: at('nav.tenants'),
        icon: <Store size={20} />,
        href: '/tenants',
        module: 'inventory',
        need: 'platform:tenants_read',
      },
      {
        key: 'audit',
        label: at('nav.audit'),
        icon: <ScrollText size={20} />,
        href: '/audit',
        module: 'reports',
        need: 'platform:audit_read',
      },
    ];
    return all.filter((i) => !i.need || can(i.need)).map(({ need: _need, ...rest }) => rest);
  }, [at, can]);

  const segment = pathname.split('/')[1] ?? '';
  const activeKey =
    items.find((i) => i.key === segment)?.key ?? (segment === '' ? 'dashboard' : '');

  if (status === 'loading' || status === 'signedOut' || !me) return <PageLoader />;

  const menu: MenuItemDef[] = [
    {
      key: 'account',
      label: at('nav.account'),
      icon: <UserRound size={18} />,
      onSelect: () => router.push('/account'),
    },
    {
      key: 'out',
      label: t('common.signOut'),
      icon: <LogOut size={18} />,
      onSelect: () => void signOut(),
    },
  ];

  return (
    <AppShell
      sidebar={{
        brand: <CafeOSLogo suffix="Platform" />,
        brandCompact: <CafeOSMark size={40} />,
        items,
        activeKey,
      }}
      topbarStart={me.platformRole ? platformLabel(me.platformRole) : ''}
      topbarEnd={
        <>
          <LanguageToggle />
          <ThemeToggle />
          <Menu
            triggerLabel={`${t('common.accountMenu')}: ${me.user.displayName}`}
            trigger={
              <>
                <span
                  className="cos-initials grid size-10 place-items-center rounded-full bg-intent-dashboard font-bold text-intent-dashboard-fg"
                  data-initials={initials(me.user.displayName)}
                  aria-hidden="true"
                />
                <span className="hidden max-w-32 truncate font-semibold sm:inline">
                  {me.user.displayName}
                </span>
              </>
            }
            items={menu}
          />
        </>
      }
    >
      <PageTransition transitionKey={pathname}>{children}</PageTransition>
    </AppShell>
  );
}
