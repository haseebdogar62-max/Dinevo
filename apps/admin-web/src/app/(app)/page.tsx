'use client';

import { Building2, Check, KeyRound, ShieldCheck, UserCog, UserPlus } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  GradientHeader,
  NotificationItem,
  ProgressBar,
  Skeleton,
  StatCard,
} from '@cafeos/design-system';
import { useTheme } from '@cafeos/design-system';
import type { AuditItem } from '@cafeos/validation';
import {
  relativeTime,
  useApi,
  useDescribeError,
  useQuery,
  useSession,
  useT,
} from '@cafeos/web-core/client';
import { useAppT } from '@/messages';

type ActionKey = Parameters<ReturnType<typeof useT>>[0];
const tone = (o: string) => (o === 'FAILURE' ? 'error' : o === 'DENIED' ? 'warning' : 'info');

export default function DashboardPage() {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const { locale } = useTheme();
  const describe = useDescribeError();
  const { me, membership, can } = useSession();

  const branches = useQuery(() => api.branches.list(), [api], can('branches:read'));
  const staff = useQuery(() => api.staff.list(), [api], can('staff:read'));
  const roles = useQuery(() => api.roles.list(), [api], can('roles:read'));
  const tenant = useQuery(() => api.tenant.get(), [api], can('tenant:read'));
  const audit = useQuery(() => api.audit.list({ limit: 6 }), [api], can('audit:read'));

  const first = (me?.user.displayName ?? '').split(' ')[0] ?? '';
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? at('dashboard.morning', { name: first })
      : hour < 18
        ? at('dashboard.afternoon', { name: first })
        : at('dashboard.evening', { name: first });

  const activeStaff = (staff.data?.items ?? []).filter(
    (m) => m.status === 'ACTIVE' || m.status === 'INVITED',
  );
  const anyError = branches.error ?? staff.error ?? roles.error ?? tenant.error;

  // Setup checklist: only steps the person can verify with data they are allowed to read.
  const steps: Array<{ key: string; label: string; done: boolean; href: string }> = [];
  if (tenant.data) {
    steps.push({
      key: 'contact',
      label: at('dashboard.setup.contact'),
      done: Boolean(tenant.data.settings?.contactPhone),
      href: '/settings',
    });
    steps.push({
      key: 'address',
      label: at('dashboard.setup.address'),
      done: Boolean(tenant.data.settings?.address),
      href: '/settings',
    });
  }
  if (branches.data)
    steps.push({
      key: 'branch',
      label: at('dashboard.setup.branchAddress'),
      done: branches.data.items.some((b) => Boolean(b.address)),
      href: '/branches',
    });
  if (staff.data)
    steps.push({
      key: 'team',
      label: at('dashboard.setup.team'),
      done: activeStaff.length > 1,
      href: '/staff',
    });
  if (me)
    steps.push({
      key: 'mfa',
      label: at('dashboard.setup.mfa'),
      done: me.user.mfaEnabled,
      href: '/account',
    });
  const done = steps.filter((s) => s.done).length;
  // Do not show a verdict ("all set") until every list the checklist depends on has been read.
  const waiting = [
    [can('tenant:read'), tenant],
    [can('branches:read'), branches],
    [can('staff:read'), staff],
  ].some(
    ([allowed, q]) =>
      allowed && !(q as { data: unknown; error: unknown }).data && !(q as { error: unknown }).error,
  );

  return (
    <div className="grid gap-6">
      <GradientHeader
        title={greeting}
        subtitle={at('dashboard.subtitle', { restaurant: membership?.tenantName ?? '' })}
        actions={
          <>
            {can('branches:manage') ? (
              <Button intent="add" href="/branches?new=1" icon={<Building2 size={18} />}>
                {at('dashboard.addBranch')}
              </Button>
            ) : null}
            {can('staff:manage') ? (
              <Button intent="search" href="/staff?new=1" icon={<UserPlus size={18} />}>
                {at('dashboard.inviteStaff')}
              </Button>
            ) : null}
          </>
        }
      />

      {anyError ? (
        <Card>
          <p role="alert" className="cos-field__error">
            {at('dashboard.loadError')} {describe(anyError)}
          </p>
        </Card>
      ) : null}

      <section
        aria-label={at('nav.dashboard')}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {can('branches:read') ? (
          <StatCard
            label={at('dashboard.stats.branches')}
            value={branches.data ? branches.data.items.length : null}
            loading={branches.loading && !branches.data}
            icon={<Building2 size={22} />}
            module="inventory"
          />
        ) : null}
        {can('staff:read') ? (
          <StatCard
            label={at('dashboard.stats.team')}
            value={staff.data ? staff.data.items.filter((m) => m.status === 'ACTIVE').length : null}
            loading={staff.loading && !staff.data}
            hint={at('dashboard.teamHint')}
            icon={<UserPlus size={22} />}
            module="staff"
          />
        ) : null}
        {can('roles:read') ? (
          <StatCard
            label={at('dashboard.stats.roles')}
            value={roles.data ? roles.data.items.length : null}
            loading={roles.loading && !roles.data}
            icon={<UserCog size={22} />}
            module="reports"
          />
        ) : null}
        <StatCard
          label={at('dashboard.stats.security')}
          value={me ? (me.user.mfaEnabled ? at('dashboard.on') : at('dashboard.off')) : null}
          hint={at('dashboard.securityHint')}
          icon={me?.user.mfaEnabled ? <ShieldCheck size={22} /> : <KeyRound size={22} />}
          module="delivery"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card padding="lg" className="lg:col-span-2" aria-labelledby="setup-title">
          <h2 id="setup-title" className="cos-card__title">
            {at('dashboard.setup.title')}
          </h2>
          {steps.length === 0 || waiting ? (
            <div className="mt-4">
              <Skeleton height={120} />
            </div>
          ) : (
            <div className="mt-4 grid gap-4">
              <ProgressBar
                label={at('dashboard.setup.progress', { done, total: steps.length })}
                value={done}
                max={steps.length}
                gradient="ocean"
                showValue={false}
              />
              {done === steps.length ? (
                <p className="font-semibold">{at('dashboard.setup.done')}</p>
              ) : null}
              <ul className="grid gap-2">
                {steps.map((s) => (
                  <li
                    key={s.key}
                    className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2"
                  >
                    <span
                      className={`grid size-7 place-items-center rounded-full ${s.done ? 'bg-intent-save text-intent-save-fg' : 'border-2 border-line-strong'}`}
                      aria-hidden="true"
                    >
                      {s.done ? <Check size={16} /> : null}
                    </span>
                    <span
                      className={`flex-1 ${s.done ? 'text-fg-muted line-through' : 'font-semibold'}`}
                    >
                      {s.label}
                    </span>
                    {!s.done ? (
                      <Button intent="dashboard" size="sm" href={s.href}>
                        {at('dashboard.setup.go')}
                      </Button>
                    ) : (
                      <span className="cos-sr-only">{t('common.yes')}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card padding="none" className="lg:col-span-3" aria-labelledby="activity-title">
          <div className="flex items-center justify-between gap-3 px-6 pt-6">
            <h2 id="activity-title" className="cos-card__title">
              {at('dashboard.activity.title')}
            </h2>
            {can('audit:read') ? (
              <Button intent="dashboard" size="sm" href="/audit">
                {at('dashboard.activity.viewAll')}
              </Button>
            ) : null}
          </div>
          {!can('audit:read') ? (
            <EmptyState illustration="security" title={at('noAccess.title')} />
          ) : audit.loading && !audit.data ? (
            <div className="grid gap-3 p-6">
              <Skeleton height={56} />
              <Skeleton height={56} />
              <Skeleton height={56} />
            </div>
          ) : (audit.data?.items.length ?? 0) === 0 ? (
            <EmptyState illustration="orders" title={at('dashboard.activity.empty')} />
          ) : (
            <ul className="mt-2">
              {audit.data?.items.map((e: AuditItem) => (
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
      </div>
    </div>
  );
}
