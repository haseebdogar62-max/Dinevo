'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, Building2, Users } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  Skeleton,
  StatCard,
  StatusBadge,
  TextArea,
  useTheme,
  useToast,
} from '@cafeos/design-system';
import type { StatusName } from '@cafeos/design-tokens';
import { ApiError } from '@cafeos/api-client';
import {
  formatDateTime,
  useApi,
  useDescribeError,
  useQuery,
  useSession,
  useStepUp,
  useT,
} from '@cafeos/web-core/client';
import { RequirePermission } from '@/components/RequirePermission';
import { useAppT } from '@/messages';

const TENANT_STATUS: Record<string, StatusName> = {
  ACTIVE: 'verified',
  PENDING: 'pendingVerification',
  SUSPENDED: 'cancelled',
  CLOSED: 'cancelled',
};

export default function TenantPage() {
  return (
    <RequirePermission code="platform:tenants_read">
      <TenantDetail />
    </RequirePermission>
  );
}

function TenantDetail() {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const { locale } = useTheme();
  const toast = useToast();
  const describe = useDescribeError();
  const stepUp = useStepUp();
  const { can } = useSession();
  const { id } = useParams<{ id: string }>();
  const q = useQuery(() => api.platform.tenants.get(id), [api, id]);
  const [suspending, setSuspending] = useState(false);
  const [reactivating, setReactivating] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const manage = can('platform:tenants_manage');

  const change = async (status: 'ACTIVE' | 'SUSPENDED') => {
    setBusy(true);
    setError(null);
    try {
      await stepUp.run(() =>
        api.platform.tenants.setStatus(id, {
          status,
          ...(status === 'SUSPENDED' ? { reason: reason.trim() } : {}),
        }),
      );
      toast({
        tone: 'success',
        title: status === 'SUSPENDED' ? at('tenant.suspended') : at('tenant.reactivated'),
      });
      setSuspending(false);
      setReactivating(false);
      setReason('');
      await q.reload();
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  };

  if (q.error && !q.data) {
    const missing = q.error instanceof ApiError && q.error.status === 404;
    return (
      <Card>
        <EmptyState
          illustration={missing ? 'search' : 'error'}
          title={missing ? at('tenant.notFound') : describe(q.error)}
          action={
            <Button
              intent="dashboard"
              href="/tenants"
              icon={<ArrowLeft size={18} className="cos-flip" />}
            >
              {at('tenant.back')}
            </Button>
          }
        />
      </Card>
    );
  }
  const x = q.data;
  return (
    <>
      <PageHeader
        title={x?.name ?? '…'}
        description={x ? x.slug : undefined}
        module="inventory"
        breadcrumbs={
          <Breadcrumbs
            items={[{ label: at('nav.tenants'), href: '/tenants' }, { label: x?.name ?? '…' }]}
          />
        }
        actions={
          x && manage ? (
            x.status === 'ACTIVE' ? (
              <Button intent="warning" onClick={() => setSuspending(true)}>
                {at('tenant.suspend')}
              </Button>
            ) : x.status === 'SUSPENDED' ? (
              <Button intent="accept" onClick={() => setReactivating(true)}>
                {at('tenant.reactivate')}
              </Button>
            ) : null
          ) : null
        }
      />
      {!x ? (
        <Skeleton height={220} />
      ) : (
        <div className="grid gap-6">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={x.name}>
            <StatCard
              label={at('tenant.branches')}
              value={x.branches}
              icon={<Building2 size={22} />}
              module="inventory"
            />
            <StatCard
              label={at('tenant.members')}
              value={x.members}
              icon={<Users size={22} />}
              module="staff"
            />
            <Card className="grid content-center gap-2">
              <span className="cos-stat__label">{t('common.status')}</span>
              <span>
                <StatusBadge
                  status={TENANT_STATUS[x.status] ?? 'placed'}
                  label={at(`tenants.statuses.${x.status as 'ACTIVE'}`)}
                />
              </span>
            </Card>
            <Card className="grid content-center gap-2">
              <span className="cos-stat__label">{at('tenant.createdOn')}</span>
              <strong>{formatDateTime(x.createdAt, locale)}</strong>
            </Card>
          </section>
          <Card padding="lg">
            {x.status === 'SUSPENDED' ? (
              <dl className="grid gap-2">
                <div>
                  <dt className="cos-field__label">{at('tenant.suspendedOn')}</dt>
                  <dd>{x.suspendedAt ? formatDateTime(x.suspendedAt, locale) : '—'}</dd>
                </div>
                <div>
                  <dt className="cos-field__label">{at('tenant.reason')}</dt>
                  <dd>{x.suspendedReason ?? '—'}</dd>
                </div>
              </dl>
            ) : (
              <p>{at('tenant.activeNote')}</p>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={suspending}
        onClose={() => setSuspending(false)}
        title={at('tenant.suspendTitle')}
        description={at('tenant.suspendBody')}
        headerAccent="warning"
        dismissible={!busy}
        footer={
          <>
            <Button intent="cancel" onClick={() => setSuspending(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button
              intent="warning"
              onClick={() => void change('SUSPENDED')}
              loading={busy}
              disabled={reason.trim().length < 3}
            >
              {at('tenant.suspend')}
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <TextArea
            label={at('tenant.reasonLabel')}
            hint={at('tenant.reasonHint')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            data-autofocus=""
          />
          {error ? (
            <p className="cos-field__error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
      <ConfirmDialog
        open={reactivating}
        intent="accept"
        title={at('tenant.reactivateTitle')}
        message={at('tenant.reactivateBody')}
        confirmLabel={at('tenant.reactivate')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void change('ACTIVE')}
        onCancel={() => setReactivating(false)}
        loading={busy}
      />
    </>
  );
}
