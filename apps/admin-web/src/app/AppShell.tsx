import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  LogOut,
  Palette,
  Soup,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  Button,
  LocaleControl,
  Select,
  ThemeControl,
  cn,
  useMessages,
  useOnlineStatus,
  usePreferences,
} from '@dinevo/ui';
import { useBackend } from '../lib/backend';
import { useActiveRestaurant } from '../features/restaurants/activeRestaurant';
import { useRestaurant } from '../features/restaurants/RestaurantContext';
import { shellMessages } from './messages';

const ADD_RESTAURANT = '__add__';

export function AppShell() {
  const t = useMessages(shellMessages);
  const collapsed = usePreferences((state) => state.sidebarCollapsed);
  const toggleSidebar = usePreferences((state) => state.toggleSidebar);
  const online = useOnlineStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const supabase = useBackend();
  const { membership, memberships } = useRestaurant();
  const setRestaurantId = useActiveRestaurant((s) => s.setRestaurantId);

  const links = [
    { to: '/', label: t.overview, icon: LayoutDashboard },
    { to: '/menu', label: t.menu, icon: Soup },
    { to: '/design-system', label: t.designSystem, icon: Palette },
    { to: '/settings', label: t.settings, icon: Settings },
  ];

  return (
    <div className="flex min-h-dvh">
      <aside
        className={cn(
          'dv-glass sticky top-0 flex h-dvh shrink-0 flex-col gap-2 border-y-0 border-s-0 p-3 transition-[width] duration-300',
          collapsed ? 'w-[4.5rem]' : 'w-[4.5rem] md:w-64',
        )}
      >
        <div className="flex h-12 items-center gap-3 px-1.5">
          <img src="/favicon.svg" alt="" className="size-9 shrink-0 rounded-md" />
          <span
            className={cn(
              'dv-brand-text text-xl font-extrabold tracking-tight max-md:hidden',
              collapsed && 'hidden',
            )}
          >
            Dinevo
          </span>
        </div>

        <nav aria-label={t.mainNav} className="mt-2 flex flex-1 flex-col gap-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              title={label}
              className={({ isActive }) =>
                cn(
                  'flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-200',
                  'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-violet',
                  isActive
                    ? 'bg-brand-violet text-white shadow-[0_8px_24px_-12px_var(--color-brand-violet)]'
                    : 'text-ink-muted hover:bg-ink/8 hover:text-ink',
                )
              }
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className={cn('max-md:sr-only', collapsed && 'sr-only')}>{label}</span>
            </NavLink>
          ))}
        </nav>

        <Button
          variant="ghost"
          size="icon"
          className="max-md:hidden"
          onClick={toggleSidebar}
          aria-label={collapsed ? t.expand : t.collapse}
          aria-expanded={!collapsed}
          title={collapsed ? t.expand : t.collapse}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-5 rtl:-scale-x-100" aria-hidden />
          ) : (
            <PanelLeftClose className="size-5 rtl:-scale-x-100" aria-hidden />
          )}
        </Button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-end gap-3 px-4 py-3 md:px-8">
          <span
            role="status"
            className={cn(
              'me-auto inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm font-medium',
              online ? 'text-accent-green' : 'text-accent-red',
            )}
          >
            {online ? (
              <Wifi className="size-4" aria-hidden />
            ) : (
              <WifiOff className="size-4" aria-hidden />
            )}
            {online ? t.online : t.offline}
          </span>
          <Select
            aria-label={t.restaurant}
            className="w-56"
            value={membership.restaurant.id}
            onValueChange={(value) => {
              if (value === ADD_RESTAURANT) void navigate('/onboarding');
              else setRestaurantId(value);
            }}
            options={[
              ...memberships.map((m) => ({ value: m.restaurant.id, label: m.restaurant.name })),
              { value: ADD_RESTAURANT, label: t.addRestaurant },
            ]}
          />
          <LocaleControl />
          <ThemeControl compact />
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.signOut}
            title={t.signOut}
            onClick={() => void supabase.auth.signOut()}
          >
            <LogOut className="size-5 rtl:-scale-x-100" aria-hidden />
          </Button>
        </header>
        {membership.restaurant.status === 'suspended' ? (
          <p
            role="alert"
            className="mx-4 mb-2 rounded-md bg-action-delete px-4 py-2.5 text-sm font-semibold text-on-action-delete md:mx-8"
          >
            {t.suspended}
          </p>
        ) : null}

        <main className="flex-1 px-4 pb-10 md:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
