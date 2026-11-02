'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Building2,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  ScrollText,
  Settings,
  UserCog,
  Users,
  UserRound,
} from 'lucide-react';
import {
  AppShell,
  Button,
  CafeOSLogo,
  CafeOSMark,
  EmptyState,
  LanguageToggle,
  Menu,
  PageLoader,
  ThemeToggle,
  type MenuItemDef,
  type NavItem,
} from '@cafeos/design-system';
import { PageTransition } from '@cafeos/design-system';
import { bff, useDescribeError, useSession, useT } from '@cafeos/web-core/client';
import { useToast } from '@cafeos/design-system';
import { useAppT } from '@/messages';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

export function AdminShell({ children }: { children: ReactNode }) {
  const t = useT();
  const at = useAppT();
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const describe = useDescribeError();
  const { status, me, membership, can, signOut } = useSession();
  const [busy, setBusy] = useState(false);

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
      },
      {
        key: 'branches',
        label: at('nav.branches'),
        icon: <Building2 size={20} />,
        href: '/branches',
        module: 'inventory',
        need: 'branches:read',
      },
      {
        key: 'staff',
        label: at('nav.staff'),
        icon: <Users size={20} />,
        href: '/staff',
        module: 'staff',
        need: 'staff:read',
      },
      {
        key: 'roles',
        label: at('nav.roles'),
        icon: <UserCog size={20} />,
        href: '/roles',
        module: 'reports',
        need: 'roles:read',
      },
      {
        key: 'audit',
        label: at('nav.audit'),
        icon: <ScrollText size={20} />,
        href: '/audit',
        module: 'orders',
        need: 'audit:read',
      },
      {
        key: 'settings',
        label: at('nav.settings'),
        icon: <Settings size={20} />,
        href: '/settings',
        module: 'settings',
        need: 'tenant:read',
      },
    ];
    return all.filter((i) => !i.need || can(i.need)).map(({ need: _need, ...rest }) => rest);
  }, [at, can]);

  const segment = pathname.split('/')[1] ?? '';
  const activeKey =
    items.find((i) => i.key === segment)?.key ?? (segment === '' ? 'dashboard' : '');

  if (status === 'loading' || status === 'signedOut' || !me) return <PageLoader />;

  // A person with several restaurants who has not picked one yet.
  if (!membership) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-xl place-items-center p-6">
        <EmptyState
          illustration="branches"
          headingLevel={2}
          title={t('login.chooseRestaurant')}
          description={t('login.chooseRestaurantBody')}
          action={
            <div className="grid gap-3">
              {me.memberships.map((m) => (
                <Button
                  key={m.tenantId}
                  intent="dashboard"
                  loading={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await bff.switchTenant(m.tenantId);
                      window.location.reload();
                    } catch (e) {
                      toast({ tone: 'error', title: describe(e) });
                      setBusy(false);
                    }
                  }}
                >
                  {m.tenantName}
                </Button>
              ))}
            </div>
          }
        />
      </main>
    );
  }

  const others = me.memberships.filter((m) => m.tenantId !== membership.tenantId);
  const menu: MenuItemDef[] = [
    {
      key: 'account',
      label: at('nav.account'),
      icon: <UserRound size={18} />,
      onSelect: () => router.push('/account'),
    },
    ...others.map((m) => ({
      key: `sw-${m.tenantId}`,
      label: m.tenantName,
      icon: <RefreshCw size={18} />,
      onSelect: async () => {
        try {
          await bff.switchTenant(m.tenantId);
          window.location.assign('/');
        } catch (e) {
          toast({ tone: 'error', title: describe(e) });
        }
      },
    })),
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
        brand: <CafeOSLogo suffix="Admin" />,
        brandCompact: <CafeOSMark size={40} />,
        items,
        activeKey,
      }}
      topbarStart={membership.tenantName}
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
