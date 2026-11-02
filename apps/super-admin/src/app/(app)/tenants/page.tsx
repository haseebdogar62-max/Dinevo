'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, Plus } from 'lucide-react';
import { validateSlug } from '@cafeos/business-rules';
import { z } from 'zod';
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  FilterChips,
  Modal,
  PageHeader,
  SearchField,
  StatusBadge,
  TextField,
  useTheme,
  useToast,
  type Column,
} from '@cafeos/design-system';
import type { StatusName } from '@cafeos/design-tokens';
import type { PlatformTenant } from '@cafeos/validation';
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
const STATUSES = ['ACTIVE', 'SUSPENDED', 'PENDING', 'CLOSED'] as const;

const slugify = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');

export default function TenantsPage() {
  return (
    <RequirePermission code="platform:tenants_read">
      <Suspense fallback={null}>
        <Tenants />
      </Suspense>
    </RequirePermission>
  );
}

function Tenants() {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const { locale } = useTheme();
  const toast = useToast();
  const describe = useDescribeError();
  const { can } = useSession();
  const params = useSearchParams();
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [status, setStatus] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const manage = can('platform:tenants_manage');

  // Typing searches after a short pause instead of on every keystroke.
  useEffect(() => {
    const id = window.setTimeout(() => setApplied(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);
  useEffect(() => {
    if (params.get('new') === '1' && manage) setCreating(true);
  }, [params, manage]);

  const list = useQuery(
    () =>
      api.platform.tenants.list({
        limit: 100,
        ...(applied ? { search: applied } : {}),
        ...(status[0] ? { status: status[0] as (typeof STATUSES)[number] } : {}),
      }),
    [api, applied, status],
  );

  const columns: Column<PlatformTenant>[] = [
    {
      key: 'name',
      header: at('tenants.name'),
      primary: true,
      sortable: true,
      value: (r) => r.name,
      render: (r) => <strong>{r.name}</strong>,
    },
    { key: 'slug', header: at('tenants.slug'), render: (r) => <code dir="ltr">{r.slug}</code> },
    {
      key: 'status',
      header: at('tenants.status'),
      render: (r) => (
        <StatusBadge
          size="sm"
          status={TENANT_STATUS[r.status] ?? 'placed'}
          label={at(`tenants.statuses.${r.status as 'ACTIVE'}`)}
        />
      ),
    },
    {
      key: 'created',
      header: at('tenants.created'),
      sortable: true,
      value: (r) => r.createdAt,
      render: (r) => formatDateTime(r.createdAt, locale),
    },
  ];

  return (
    <>
      <PageHeader
        title={at('tenants.title')}
        description={at('tenants.description')}
        module="inventory"
        actions={
          manage ? (
            <Button intent="add" icon={<Plus size={18} />} onClick={() => setCreating(true)}>
              {at('tenants.add')}
            </Button>
          ) : null
        }
      />
      <div className="mb-4 grid gap-3">
        <SearchField label={at('tenants.search')} value={search} onChange={setSearch} />
        <FilterChips
          ariaLabel={at('tenants.statusLabel')}
          multiple={false}
          value={status}
          onChange={setStatus}
          options={STATUSES.map((s) => ({ value: s, label: at(`tenants.statuses.${s}`) }))}
        />
      </div>
      {list.error && !list.data ? (
        <Card>
          <EmptyState
            illustration="error"
            title={describe(list.error)}
            action={
              <Button intent="search" onClick={() => void list.reload()}>
                {t('common.retry')}
              </Button>
            }
          />
        </Card>
      ) : (
        <DataTable
          caption={at('tenants.table')}
          columns={columns}
          rows={list.data?.items ?? []}
          rowKey={(r) => r.id}
          loading={list.loading && !list.data}
          empty={
            <EmptyState
              illustration="search"
              title={at('tenants.emptyTitle')}
              description={at('tenants.emptyBody')}
            />
          }
          rowActions={(r) => (
            <Button
              intent="dashboard"
              size="sm"
              href={`/tenants/${r.id}`}
              iconEnd={<ArrowUpRight size={16} className="cos-flip" />}
            >
              {at('tenants.open')}
            </Button>
          )}
        />
      )}
      <CreateTenantDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={async () => {
          setCreating(false);
          toast({ tone: 'success', title: at('tenants.created_ok') });
          await list.reload();
        }}
      />
    </>
  );
}

function CreateTenantDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void | Promise<void>;
}) {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const describe = useDescribeError();
  const stepUp = useStepUp();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setSlug('');
    setSlugTouched(false);
    setOwnerName('');
    setOwnerEmail('');
    setTouched(false);
    setError(null);
  }, [open]);

  const slugState = validateSlug(slug);
  const emailOk = z.email().safeParse(ownerEmail.trim()).success;
  const slugError = !slugState.ok
    ? slugState.problem === 'reserved'
      ? at('tenants.slugReserved')
      : at('tenants.slugInvalid')
    : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !slugState.ok || !ownerName.trim() || !emailOk) return;
    setBusy(true);
    setError(null);
    try {
      await stepUp.run(() =>
        api.platform.tenants.create({
          name: name.trim(),
          slug,
          ownerEmail: ownerEmail.trim(),
          ownerName: ownerName.trim(),
        }),
      );
      await onCreated();
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409 ? at('tenants.slugReserved') : describe(err),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={at('tenants.createTitle')}
      description={at('tenants.createBody')}
      dismissible={!busy}
      footer={
        <>
          <Button intent="cancel" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button intent="add" type="submit" form="tenant-form" loading={busy}>
            {at('tenants.send')}
          </Button>
        </>
      }
    >
      <form id="tenant-form" className="grid gap-4" onSubmit={submit} noValidate>
        <TextField
          label={at('tenants.restaurantName')}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          required
          maxLength={120}
          data-autofocus=""
          error={touched && !name.trim() ? at('tenants.nameRequired') : undefined}
        />
        <TextField
          label={at('tenants.slugLabel')}
          hint={at('tenants.slugHint')}
          dir="ltr"
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value.toLowerCase());
            setSlugTouched(true);
          }}
          required
          maxLength={40}
          error={
            (touched || slugTouched) && slug.length > 0
              ? slugError
              : touched
                ? at('tenants.slugInvalid')
                : undefined
          }
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={at('tenants.ownerName')}
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            required
            maxLength={120}
            error={touched && !ownerName.trim() ? at('tenants.ownerNameRequired') : undefined}
          />
          <TextField
            label={at('tenants.ownerEmail')}
            type="email"
            dir="ltr"
            inputMode="email"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            required
            error={touched && !emailOk ? at('tenants.ownerEmailInvalid') : undefined}
          />
        </div>
        {error ? (
          <p className="cos-field__error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
