'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  TextField,
  useToast,
  type Column,
} from '@cafeos/design-system';
import type { Branch } from '@cafeos/validation';
import { ApiError } from '@cafeos/api-client';
import {
  fieldErrorsOf,
  useApi,
  useDescribeError,
  useQuery,
  useSession,
  useStepUp,
  useT,
} from '@cafeos/web-core/client';
import { RequirePermission } from '@/components/RequirePermission';
import { useAppT } from '@/messages';

const CODE = /^[A-Z0-9][A-Z0-9_-]{0,19}$/;

export default function BranchesPage() {
  return (
    <RequirePermission code="branches:read">
      <Suspense fallback={null}>
        <Branches />
      </Suspense>
    </RequirePermission>
  );
}

function Branches() {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const toast = useToast();
  const describe = useDescribeError();
  const stepUp = useStepUp();
  const { can } = useSession();
  const params = useSearchParams();
  const list = useQuery(() => api.branches.list(), [api]);
  const [editing, setEditing] = useState<Branch | 'new' | null>(null);
  const [removing, setRemoving] = useState<Branch | null>(null);
  const [busy, setBusy] = useState(false);
  const manage = can('branches:manage');

  useEffect(() => {
    if (params.get('new') === '1' && manage) setEditing('new');
  }, [params, manage]);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await stepUp.run(() => api.branches.remove(removing.id));
      toast({ tone: 'success', title: at('branches.deleted') });
      setRemoving(null);
      await list.reload();
    } catch (e) {
      toast({
        tone: 'error',
        title:
          e instanceof ApiError && e.status === 409 ? at('branches.cannotDeleteMain') : describe(e),
      });
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Branch>[] = [
    {
      key: 'name',
      header: at('branches.name'),
      primary: true,
      sortable: true,
      value: (b) => b.name,
      render: (b) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <strong>{b.name}</strong>
          {b.isDefault ? <span className="cos-pill">{at('branches.main')}</span> : null}
        </span>
      ),
    },
    { key: 'code', header: at('branches.code'), render: (b) => <code>{b.code}</code> },
    { key: 'address', header: at('branches.address'), render: (b) => b.address ?? '—' },
    {
      key: 'phone',
      header: at('branches.phone'),
      render: (b) => <span dir="ltr">{b.phone ?? '—'}</span>,
    },
    {
      key: 'status',
      header: at('branches.status'),
      render: (b) => (
        <StatusBadge
          size="sm"
          status={b.status === 'ACTIVE' ? 'verified' : 'pendingVerification'}
          label={b.status === 'ACTIVE' ? at('branches.active') : at('branches.inactive')}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={at('branches.title')}
        description={at('branches.description')}
        module="inventory"
        actions={
          manage ? (
            <Button intent="add" icon={<Plus size={18} />} onClick={() => setEditing('new')}>
              {at('branches.add')}
            </Button>
          ) : null
        }
      />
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
          caption={at('branches.table')}
          columns={columns}
          rows={list.data?.items ?? []}
          rowKey={(b) => b.id}
          loading={list.loading && !list.data}
          empty={
            <EmptyState
              illustration="branches"
              title={at('branches.emptyTitle')}
              description={at('branches.emptyBody')}
              action={
                manage ? (
                  <Button intent="add" onClick={() => setEditing('new')}>
                    {at('branches.add')}
                  </Button>
                ) : undefined
              }
            />
          }
          rowActions={
            manage
              ? (b) => (
                  <>
                    <Button
                      intent="edit"
                      size="sm"
                      icon={<Pencil size={16} />}
                      onClick={() => setEditing(b)}
                    >
                      {t('common.edit')}
                    </Button>
                    {!b.isDefault ? (
                      <Button
                        intent="delete"
                        size="sm"
                        icon={<Trash2 size={16} />}
                        onClick={() => setRemoving(b)}
                      >
                        {t('common.delete')}
                      </Button>
                    ) : null}
                  </>
                )
              : undefined
          }
        />
      )}
      <BranchDialog
        branch={editing}
        onClose={() => setEditing(null)}
        onSaved={async (msg) => {
          setEditing(null);
          toast({ tone: 'success', title: msg });
          await list.reload();
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        intent="delete"
        icon={<Building2 size={22} />}
        title={at('branches.deleteTitle')}
        message={at('branches.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
        loading={busy}
      />
    </>
  );
}

function BranchDialog({
  branch,
  onClose,
  onSaved,
}: {
  branch: Branch | 'new' | null;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const describe = useDescribeError();
  const stepUp = useStepUp();
  const isNew = branch === 'new';
  const existing = branch && branch !== 'new' ? branch : null;
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (branch === null) return;
    setName(existing?.name ?? '');
    setCode(existing?.code ?? '');
    setAddress(existing?.address ?? '');
    setPhone(existing?.phone ?? '');
    setStatus(existing?.status ?? 'ACTIVE');
    setError(null);
    setFields({});
    setTouched(false);
  }, [branch, existing]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || (isNew && !CODE.test(code))) return;
    setBusy(true);
    setError(null);
    try {
      if (isNew) {
        await stepUp.run(() =>
          api.branches.create({
            name: name.trim(),
            code,
            address: address.trim() || undefined,
            phone: phone.trim() || undefined,
          }),
        );
        await onSaved(at('branches.created'));
      } else if (existing) {
        await stepUp.run(() =>
          api.branches.update(existing.id, {
            name: name.trim(),
            address: address.trim(),
            phone: phone.trim(),
            status: status as 'ACTIVE' | 'INACTIVE',
          }),
        );
        await onSaved(at('branches.updated'));
      }
    } catch (err) {
      setFields(fieldErrorsOf(err));
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={branch !== null}
      onClose={onClose}
      title={isNew ? at('branches.createTitle') : at('branches.editTitle')}
      dismissible={!busy}
      footer={
        <>
          <Button intent="cancel" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button intent="save" type="submit" form="branch-form" loading={busy}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form id="branch-form" className="grid gap-4" onSubmit={submit} noValidate>
        <TextField
          label={at('branches.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          required
          data-autofocus=""
          error={touched && !name.trim() ? at('branches.nameRequired') : fields.name}
        />
        {isNew ? (
          <TextField
            label={at('branches.code')}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={20}
            required
            hint={at('branches.codeHint')}
            dir="ltr"
            error={touched && !CODE.test(code) ? at('branches.codeInvalid') : fields.code}
          />
        ) : null}
        <TextField
          label={at('branches.address')}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          maxLength={300}
          showOptional
          error={fields.address}
        />
        <TextField
          label={at('branches.phone')}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          maxLength={32}
          inputMode="tel"
          dir="ltr"
          showOptional
          error={fields.phone}
        />
        {!isNew ? (
          <Select
            label={at('branches.status')}
            value={status}
            onChange={setStatus}
            options={[
              { value: 'ACTIVE', label: at('branches.active') },
              { value: 'INACTIVE', label: at('branches.inactive') },
            ]}
          />
        ) : null}
        {error ? (
          <p className="cos-field__error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
