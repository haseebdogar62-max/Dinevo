'use client';

import { Activity, Building2, ShieldAlert, Store, StoreIcon, Users } from 'lucide-react';
import {
  Button,
  Card,
  Chart,
  EmptyState,
  GradientHeader,
  NotificationItem,
  Skeleton,
  StatCard,
  StatusBadge,
  useTheme,
} from '@cafeos/design-system';
import type { StatusName } from '@cafeos/design-tokens';
import {
  relativeTime,
  useApi,
  useDescribeError,
  useQuery,
  useSession,
  useT,
} from '@cafeos/web-core/client';
import { RequirePermission } from '@/components/RequirePermission';
import { useAppT } from '@/messages';

type ActionKey = Parameters<ReturnType<typeof useT>>[0];
const tone = (o: string) => (o === 'FAILURE' ? 'error' : o === 'DENIED' ? 'warning' : 'info');
const TENANT_STATUS: Record<string, StatusName> = {
  ACTIVE: 'verified',
  PENDING: 'pendingVerification',
  SUSPENDED: 'cancelled',
  CLOSED: 'cancelled',
};

export default function OverviewPage() {
  return (
    <RequirePermission code="platform:tenants_read">
      <Overview />
    </RequirePermission>
  );
}

function Overview() {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const { locale } = useTheme();
  const describe = useDescribeError();
  const { me, can } = useSession();
  const overview = useQuery(() => api.platform.overview(), [api]);
  const tenants = useQuery(() => api.platform.tenants.list({ limit: 5 }), [api]);
  const audit = useQuery(
    () => api.audit.listPlatform({ limit: 6 }),
    [api],
    can('platform:audit_read'),
  );

  const o = overview.data;
  const first = (me?.user.displayName ?? '').split(' ')[0] ?? '';
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? at('dashboard.greetingMorning', { name: first })
      : hour < 18
        ? at('dashboard.greetingAfternoon', { name: first })
        : at('dashboard.greetingEvening', { name: first });
  const num = (n: number | undefined) => (o ? (n as number) : null);
  const loading = overview.loading && !o;

  return (
    <div className="grid gap-6">
      <GradientHeader
        title={greeting}
        subtitle={at('dashboard.subtitle')}
        actions={
          can('platform:tenants_manage') ? (
            <Button intent="add" href="/tenants?new=1" icon={<Store size={18} />}>
              {at('dashboard.addTenant')}
            </Button>
          ) : null
        }
      />
      {overview.error && !o ? (
        <Card>
          <p role="alert" className="cos-field__error">
            {at('dashboard.loadError')} {describe(overview.error)}
          </p>
        </Card>
      ) : null}

      <section
        aria-label={at('nav.dashboard')}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label={at('dashboard.stats.total')}
          value={num(o?.tenants.total)}
          loading={loading}
          icon={<Store size={22} />}
          module="inventory"
        />
        <StatCard
          label={at('dashboard.stats.active')}
          value={num(o?.tenants.active)}
          loading={loading}
          icon={<StoreIcon size={22} />}
          module="delivery"
        />
        <StatCard
          label={at('dashboard.stats.suspended')}
          value={num(o?.tenants.suspended)}
          loading={loading}
          icon={<ShieldAlert size={22} />}
          module="kitchen"
        />
        <StatCard
          label={at('dashboard.stats.branches')}
          value={num(o?.branches)}
          loading={loading}
          icon={<Building2 size={22} />}
          module="reports"
        />
        <StatCard
          label={at('dashboard.stats.members')}
          value={num(o?.activeMembers)}
          loading={loading}
          icon={<Users size={22} />}
          module="staff"
        />
        <StatCard
          label={at('dashboard.stats.events')}
          value={num(o?.auditEvents24h)}
          loading={loading}
          icon={<Activity size={22} />}
          module="orders"
        />
        <StatCard
          label={at('dashboard.stats.failed')}
          value={num(o?.failedLogins24h)}
          loading={loading}
          hint={at('dashboard.failedHint')}
          icon={<ShieldAlert size={22} />}
          module="expenses"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card padding="lg" className="lg:col-span-2" aria-labelledby="dist-title">
          <h2 id="dist-title" className="cos-card__title">
            {at('dashboard.distribution')}
          </h2>
          <div className="mt-4">
            {loading ? (
              <Skeleton height={240} />
            ) : o ? (
              <Chart
                type="bar"
                xKey="status"
                ariaLabel={at('dashboard.distributionLabel')}
                height={240}
                data={[
                  { status: at('tenants.statuses.ACTIVE'), count: o.tenants.active },
                  { status: at('tenants.statuses.PENDING'), count: o.tenants.pending },
                  { status: at('tenants.statuses.SUSPENDED'), count: o.tenants.suspended },
                  { status: at('tenants.statuses.CLOSED'), count: o.tenants.closed },
                ]}
                series={[{ key: 'count', label: at('dashboard.stats.total'), color: 'indigo' }]}
                empty={<EmptyState illustration="branches" title={at('dashboard.emptyTenants')} />}
              />
            ) : null}
          </div>
          {o ? (
            <p className="mt-3 text-sm text-fg-muted">
              {at('dashboard.updated', { when: relativeTime(o.generatedAt, t, locale) })}
            </p>
          ) : null}
        </Card>

        <Card padding="none" className="lg:col-span-3" aria-labelledby="newest-title">
          <div className="flex items-center justify-between gap-3 px-6 pt-6">
            <h2 id="newest-title" className="cos-card__title">
              {at('dashboard.newest')}
            </h2>
            <Button intent="dashboard" size="sm" href="/tenants">
              {at('dashboard.viewAll')}
            </Button>
          </div>
          {tenants.loading && !tenants.data ? (
            <div className="grid gap-3 p-6">
              <Skeleton height={48} />
              <Skeleton height={48} />
              <Skeleton height={48} />
            </div>
          ) : (tenants.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              illustration="branches"
              title={at('dashboard.emptyTenants')}
              description={at('dashboard.emptyTenantsBody')}
            />
          ) : (
            <ul className="mt-2">
              {tenants.data?.items.map((x) => (
                <li
                  key={x.id}
                  className="flex items-center justify-between gap-3 border-b border-line px-6 py-3 last:border-0"
                >
                  <span className="grid">
                    <a href={`/tenants/${x.id}`} className="font-bold hover:underline">
                      {x.name}
                    </a>
                    <span className="text-sm text-fg-muted" dir="ltr">
                      {x.slug}
                    </span>
                  </span>
                  <StatusBadge
                    size="sm"
                    status={TENANT_STATUS[x.status] ?? 'placed'}
                    label={at(`tenants.statuses.${x.status as 'ACTIVE'}`)}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {can('platform:audit_read') ? (
        <Card padding="none" aria-labelledby="recent-title">
          <div className="flex items-center justify-between gap-3 px-6 pt-6">
            <h2 id="recent-title" className="cos-card__title">
              {at('dashboard.recent')}
            </h2>
            <Button intent="dashboard" size="sm" href="/audit">
              {at('dashboard.viewAll')}
            </Button>
          </div>
          {audit.loading && !audit.data ? (
            <div className="grid gap-3 p-6">
              <Skeleton height={48} />
              <Skeleton height={48} />
            </div>
          ) : (
            <ul className="mt-2">
              {audit.data?.items.map((e) => (
                <NotificationItem
                  key={e.id}
                  tone={tone(e.outcome)}
                  title={
                    t(`audit.actions.${e.action}` as ActionKey) === `audit.actions.${e.action}`
                      ? e.action.toLowerCase().replace(/_/g, ' ')
                      : t(`audit.actions.${e.action}` as ActionKey)
                  }
                  time={relativeTime(e.createdAt, t, locale)}
                />
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
