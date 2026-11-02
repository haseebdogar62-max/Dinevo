'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Trash2, UserPlus } from 'lucide-react';
import { z } from 'zod';
import {
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
  Switch,
  TextField,
  useTheme,
  useToast,
  type Column,
} from '@cafeos/design-system';
import type { Branch, Role, StaffMember } from '@cafeos/validation';
import {
  formatDateTime,
  useApi,
  useDescribeError,
  useQuery,
  useRoleLabel,
  useSession,
  useStepUp,
  useT,
} from '@cafeos/web-core/client';
import { RequirePermission } from '@/components/RequirePermission';
import { useAppT } from '@/messages';

const STATUS = {
  ACTIVE: 'verified',
  INVITED: 'pendingVerification',
  SUSPENDED: 'cancelled',
  REMOVED: 'cancelled',
} as const;

export default function StaffPage() {
  return (
    <RequirePermission code="staff:read">
      <Suspense fallback={null}>
        <Staff />
      </Suspense>
    </RequirePermission>
  );
}

function Staff() {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const { locale } = useTheme();
  const toast = useToast();
  const describe = useDescribeError();
  const stepUp = useStepUp();
  const { can, me } = useSession();
  const params = useSearchParams();
  const manage = can('staff:manage');
  const members = useQuery(() => api.staff.list(), [api]);
  const roles = useQuery(() => api.roles.list(), [api], can('roles:read'));
  const branches = useQuery(() => api.branches.list(), [api], can('branches:read'));
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null);
  const [removing, setRemoving] = useState<StaffMember | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.get('new') === '1' && manage) setEditing('new');
  }, [params, manage]);

  const roleLabel = useRoleLabel();
  const label = (code: string) =>
    roleLabel(code, roles.data?.items.find((r) => r.code === code)?.name);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await stepUp.run(() => api.staff.remove(removing.id));
      toast({ tone: 'success', title: at('staff.removed') });
      setRemoving(null);
      await members.reload();
    } catch (e) {
      toast({ tone: 'error', title: describe(e) });
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<StaffMember>[] = [
    {
      key: 'member',
      header: at('staff.member'),
      primary: true,
      sortable: true,
      value: (m) => m.user.displayName,
      render: (m) => (
        <span className="grid">
          <strong>
            {m.user.displayName}
            {m.user.id === me?.user.id ? (
              <span className="cos-pill ms-2">{t('common.you')}</span>
            ) : null}
          </strong>
          <span className="text-fg-muted text-sm" dir="ltr">
            {m.user.email}
          </span>
        </span>
      ),
    },
    {
      key: 'roles',
      header: at('staff.roles'),
      render: (m) => (
        <span className="inline-flex flex-wrap gap-1">
          {m.roles.map((r) => (
            <span key={r} className="cos-pill">
              {label(r)}
            </span>
          ))}
        </span>
      ),
    },
    {
      key: 'branches',
      header: at('staff.branches'),
      render: (m) =>
        m.allBranches
          ? at('staff.allBranches')
          : at('staff.someBranches', { n: m.branchIds.length }),
    },
    {
      key: 'status',
      header: t('common.status'),
      render: (m) => {
        const text =
          m.status === 'ACTIVE'
            ? at('staff.statusActive')
            : m.status === 'INVITED'
              ? at('staff.statusInvited')
              : m.status === 'SUSPENDED'
                ? at('staff.statusSuspended')
                : at('staff.statusRemoved');
        return (
          <StatusBadge
            size="sm"
            status={STATUS[m.status as keyof typeof STATUS] ?? 'placed'}
            label={text}
          />
        );
      },
    },
    {
      key: 'last',
      header: at('staff.lastSignIn'),
      render: (m) =>
        m.user.lastLoginAt ? formatDateTime(m.user.lastLoginAt, locale) : t('common.never'),
    },
  ];

  return (
    <>
      <PageHeader
        title={at('staff.title')}
        description={at('staff.description')}
        module="staff"
        actions={
          manage ? (
            <Button intent="add" icon={<UserPlus size={18} />} onClick={() => setEditing('new')}>
              {at('staff.invite')}
            </Button>
          ) : null
        }
      />
      {members.error && !members.data ? (
        <Card>
          <EmptyState
            illustration="error"
            title={describe(members.error)}
            action={
              <Button intent="search" onClick={() => void members.reload()}>
                {t('common.retry')}
              </Button>
            }
          />
        </Card>
      ) : (
        <DataTable
          caption={at('staff.table')}
          columns={columns}
          rows={(members.data?.items ?? []).filter((m) => m.status !== 'REMOVED')}
          rowKey={(m) => m.id}
          loading={members.loading && !members.data}
          empty={
            <EmptyState
              illustration="staff"
              title={at('staff.emptyTitle')}
              description={at('staff.emptyBody')}
            />
          }
          rowActions={
            manage
              ? (m) => (
                  <>
                    <Button
                      intent="edit"
                      size="sm"
                      icon={<Pencil size={16} />}
                      onClick={() => setEditing(m)}
                    >
                      {t('common.edit')}
                    </Button>
                    {m.user.id !== me?.user.id ? (
                      <Button
                        intent="delete"
                        size="sm"
                        icon={<Trash2 size={16} />}
                        onClick={() => setRemoving(m)}
                      >
                        {t('common.remove')}
                      </Button>
                    ) : null}
                  </>
                )
              : undefined
          }
        />
      )}
      <StaffDialog
        target={editing}
        roles={roles.data?.items ?? []}
        branches={branches.data?.items ?? []}
        label={label}
        onClose={() => setEditing(null)}
        onSaved={async (msg) => {
          setEditing(null);
          toast({ tone: 'success', title: msg });
          await members.reload();
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        intent="delete"
        title={at('staff.removeTitle')}
        message={at('staff.removeBody')}
        confirmLabel={t('common.remove')}
        cancelLabel={t('common.cancel')}
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
        loading={busy}
      />
    </>
  );
}

function StaffDialog({
  target,
  roles,
  branches,
  label,
  onClose,
  onSaved,
}: {
  target: StaffMember | 'new' | null;
  roles: Role[];
  branches: Branch[];
  label: (code: string) => string;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const describe = useDescribeError();
  const stepUp = useStepUp();
  const isNew = target === 'new';
  const existing = target && target !== 'new' ? target : null;
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [all, setAll] = useState(true);
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [suspended, setSuspended] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (target === null) return;
    setEmail(existing?.user.email ?? '');
    setName(existing?.user.displayName ?? '');
    setRoleCodes(existing?.roles ?? ['STAFF']);
    setAll(existing?.allBranches ?? true);
    setBranchIds(existing?.branchIds ?? []);
    setSuspended(existing?.status === 'SUSPENDED');
    setError(null);
    setTouched(false);
  }, [target, existing]);

  const toggle = (list: string[], v: string, on: boolean) =>
    on ? [...new Set([...list, v])] : list.filter((x) => x !== v);
  const emailOk = z.email().safeParse(email.trim()).success;
  const invalid =
    (isNew && (!emailOk || !name.trim())) ||
    roleCodes.length === 0 ||
    (!all && branchIds.length === 0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    setBusy(true);
    setError(null);
    try {
      if (isNew) {
        await stepUp.run(() =>
          api.staff.create({
            email: email.trim(),
            displayName: name.trim(),
            roleCodes,
            allBranches: all,
            branchIds: all ? [] : branchIds,
          }),
        );
        await onSaved(at('staff.invited'));
      } else if (existing) {
        await stepUp.run(() =>
          api.staff.update(existing.id, {
            roleCodes,
            allBranches: all,
            branchIds: all ? [] : branchIds,
            status: suspended ? 'SUSPENDED' : 'ACTIVE',
          }),
        );
        await onSaved(at('staff.updated'));
      }
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      size="lg"
      title={isNew ? at('staff.inviteTitle') : at('staff.editTitle')}
      dismissible={!busy}
      footer={
        <>
          <Button intent="cancel" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button intent={isNew ? 'add' : 'save'} type="submit" form="staff-form" loading={busy}>
            {isNew ? at('staff.sendInvite') : t('common.save')}
          </Button>
        </>
      }
    >
      <form id="staff-form" className="grid gap-5" onSubmit={submit} noValidate>
        {isNew ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={at('staff.displayName')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              data-autofocus=""
              error={touched && !name.trim() ? at('staff.nameRequired') : undefined}
            />
            <TextField
              label={at('staff.email')}
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              inputMode="email"
              error={touched && !emailOk ? at('staff.emailInvalid') : undefined}
            />
          </div>
        ) : (
          <p className="font-bold">
            {existing?.user.displayName}{' '}
            <span className="text-fg-muted font-normal" dir="ltr">
              ({existing?.user.email})
            </span>
          </p>
        )}
        <fieldset className="grid gap-1">
          <legend className="cos-field__label">{at('staff.rolesLabel')}</legend>
          <p className="cos-field__hint">{at('staff.rolesHint')}</p>
          {roles.length === 0 ? <p className="cos-field__hint">{t('common.loading')}</p> : null}
          {roles.map((r) => (
            <Checkbox
              key={r.code}
              label={label(r.code)}
              description={r.code === 'OWNER' ? at('staff.mfaNote') : undefined}
              checked={roleCodes.includes(r.code)}
              onChange={(on) => setRoleCodes((l) => toggle(l, r.code, on))}
            />
          ))}
          {touched && roleCodes.length === 0 ? (
            <p className="cos-field__error" role="alert">
              {at('staff.rolesHint')}
            </p>
          ) : null}
        </fieldset>
        <Switch label={at('staff.allBranchesLabel')} checked={all} onChange={setAll} />
        {!all ? (
          <fieldset className="grid gap-1">
            <legend className="cos-field__label">{at('staff.chooseBranches')}</legend>
            {branches.map((b) => (
              <Checkbox
                key={b.id}
                label={b.name}
                description={b.code}
                checked={branchIds.includes(b.id)}
                onChange={(on) => setBranchIds((l) => toggle(l, b.id, on))}
              />
            ))}
            {touched && branchIds.length === 0 ? (
              <p className="cos-field__error" role="alert">
                {at('staff.noBranchChosen')}
              </p>
            ) : null}
          </fieldset>
        ) : null}
        {!isNew ? (
          <Switch
            label={at('staff.suspendedLabel')}
            description={at('staff.suspendedHint')}
            checked={suspended}
            onChange={setSuspended}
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
