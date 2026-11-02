'use client';

import { useEffect, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import {
  Button,
  Card,
  Checkbox,
  EmptyState,
  PageHeader,
  Skeleton,
  useToast,
} from '@cafeos/design-system';
import type { Role } from '@cafeos/validation';
import {
  useApi,
  useDescribeError,
  useQuery,
  useRoleLabel,
  useSession,
  useStepUp,
  useT,
} from '@cafeos/web-core/client';
import { TENANT_PERMISSION_CODES } from '@cafeos/shared-types';
import { RequirePermission } from '@/components/RequirePermission';
import { useAppT } from '@/messages';
import type { AdminMessages } from '@/messages/en';

type PermKey = keyof AdminMessages['roles']['perm'];

export default function RolesPage() {
  return (
    <RequirePermission code="roles:read">
      <Roles />
    </RequirePermission>
  );
}

function Roles() {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const describe = useDescribeError();
  const { membership } = useSession();
  const roles = useQuery(() => api.roles.list(), [api]);
  const perms = useQuery(() => api.roles.permissions(), [api]);
  const permissionCodes = byCatalogue(perms.data?.items.map((p) => p.code) ?? []);

  return (
    <>
      <PageHeader
        title={at('roles.title')}
        description={at('roles.description')}
        module="reports"
      />
      {roles.error && !roles.data ? (
        <Card>
          <EmptyState
            illustration="error"
            title={describe(roles.error)}
            action={
              <Button intent="search" onClick={() => void roles.reload()}>
                {t('common.retry')}
              </Button>
            }
          />
        </Card>
      ) : !roles.data || !perms.data ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton height={320} />
          <Skeleton height={320} />
          <Skeleton height={320} />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {[...roles.data.items].sort(byRole).map((r) => (
            <RoleCard
              key={r.id}
              role={r}
              codes={permissionCodes}
              mine={membership?.roleCodes.includes(r.code) ?? false}
              onSaved={() => roles.reload()}
            />
          ))}
        </div>
      )}
    </>
  );
}

const ROLE_ORDER = ['OWNER', 'MANAGER', 'STAFF'];
const byRole = (a: Role, b: Role) =>
  (ROLE_ORDER.indexOf(a.code) + 1 || 99) - (ROLE_ORDER.indexOf(b.code) + 1 || 99) ||
  a.name.localeCompare(b.name);
/** Permissions in the order the catalogue defines them (grouped by resource), not alphabetically. */
const byCatalogue = (codes: string[]) => [
  ...TENANT_PERMISSION_CODES.filter((c) => codes.includes(c)),
  ...codes.filter((c) => !(TENANT_PERMISSION_CODES as readonly string[]).includes(c)),
];

function RoleCard({
  role,
  codes,
  mine,
  onSaved,
}: {
  role: Role;
  codes: string[];
  mine: boolean;
  onSaved: () => void | Promise<void>;
}) {
  const t = useT();
  const at = useAppT();
  const api = useApi();
  const toast = useToast();
  const describe = useDescribeError();
  const stepUp = useStepUp();
  const { can } = useSession();
  const roleLabel = useRoleLabel();
  const [draft, setDraft] = useState<string[]>(role.permissions);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(role.permissions), [role.permissions]);

  const locked = role.code === 'OWNER' || mine || !can('roles:manage');
  const dirty = draft.slice().sort().join() !== role.permissions.slice().sort().join();

  const save = async () => {
    setBusy(true);
    try {
      await stepUp.run(() => api.roles.setPermissions(role.id, draft));
      toast({ tone: 'success', title: at('roles.saved') });
      await onSaved();
    } catch (e) {
      toast({ tone: 'error', title: describe(e) });
    } finally {
      setBusy(false);
    }
  };

  const known = ['OWNER', 'MANAGER', 'STAFF'].includes(role.code);
  return (
    <Card padding="lg" className="grid content-start gap-4" aria-labelledby={`role-${role.code}`}>
      <header className="grid gap-1">
        <div className="flex items-center justify-between gap-2">
          <h2 id={`role-${role.code}`} className="cos-card__title">
            {roleLabel(role.code, role.name)}
          </h2>
          {role.isSystem ? <span className="cos-pill">{at('roles.system')}</span> : null}
        </div>
        <p className="cos-card__sub">
          {known
            ? at(`roles.roleDescriptions.${role.code as 'OWNER' | 'MANAGER' | 'STAFF'}`)
            : role.description}
        </p>
      </header>
      {role.code === 'OWNER' ? (
        <p className="flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-sm">
          <Lock size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
          {at('roles.ownerLocked')}
        </p>
      ) : mine ? (
        <p className="flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-sm">
          <ShieldCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
          {at('roles.yourRole')}
        </p>
      ) : null}
      <fieldset className="grid" disabled={locked}>
        <legend className="cos-field__label">{at('roles.members')}</legend>
        {codes.map((code) => {
          const on = draft.includes(code);
          // You can only hand out what you hold yourself (the API enforces this too).
          const cannotGrant = !on && !can(code);
          return (
            <Checkbox
              key={code}
              label={at(`roles.perm.${code.replace(':', '_') as PermKey}`)}
              checked={on}
              disabled={locked || cannotGrant}
              onChange={(v) => setDraft((d) => (v ? [...d, code] : d.filter((x) => x !== code)))}
            />
          );
        })}
      </fieldset>
      {!locked ? (
        <div>
          <Button intent="save" onClick={save} loading={busy} disabled={!dirty}>
            {at('roles.save')}
          </Button>
        </div>
      ) : null}
      <span className="cos-sr-only">{t('common.status')}</span>
    </Card>
  );
}
