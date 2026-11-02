'use client';

import { useState } from 'react';

import type { StatusName } from '@cafeos/design-tokens';
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  PageHeader,
  Pager,
  Select,
  StatusBadge,
  useTheme,
  type Column,
} from '@cafeos/design-system';
import type { AuditItem } from '@cafeos/validation';
import { useApi, useDescribeError, useQuery } from './data';
import { formatDateTime } from './format';
import { useT, type Paths, type CommonMessages, type DeepString } from '../i18n';

const CATEGORIES = [
  'AUTH',
  'SECURITY',
  'TENANT',
  'STAFF',
  'ROLE',
  'BRANCH',
  'PLATFORM',
  'DATA',
] as const;
const OUTCOME_STATUS: Record<string, StatusName> = {
  SUCCESS: 'completed',
  FAILURE: 'cancelled',
  DENIED: 'pendingVerification',
};
const PAGE = 25;

type Key = Paths<DeepString<CommonMessages>>;
const KNOWN_ACTIONS = new Set([
  'ACCESS_DENIED',
  'ACCOUNT_LOCKED',
  'BACKUP_CODES_REGENERATED',
  'BACKUP_CODE_USED',
  'BRANCH_CREATED',
  'BRANCH_DELETED',
  'BRANCH_UPDATED',
  'LOGIN_FAILED',
  'LOGIN_SUCCESS',
  'LOGIN_SUSPICIOUS',
  'LOGIN_BLOCKED_LOCKED',
  'LOGOUT',
  'LOGOUT_ALL',
  'MFA_DISABLED',
  'MFA_ENABLED',
  'MFA_ENROLLMENT_REQUIRED',
  'MFA_VERIFIED',
  'PASSWORD_CHANGED',
  'PASSWORD_RESET_REQUESTED',
  'PASSWORD_RESET_COMPLETED',
  'PLATFORM_STAFF_CREATED',
  'PROFILE_UPDATED',
  'REAUTH_SUCCESS',
  'REFRESH_TOKEN_REUSE',
  'REGISTER',
  'ROLE_PERMISSIONS_CHANGED',
  'SESSION_REVOKED',
  'STAFF_ADDED',
  'STAFF_UPDATED',
  'STAFF_REMOVED',
  'TENANT_CREATED',
  'TENANT_SWITCHED',
  'TENANT_UPDATED',
  'TENANT_SUSPENDED',
  'TENANT_REACTIVATED',
]);

export interface AuditTableProps {
  scope: 'tenant' | 'platform';
  /** Resolve a user id to a display name when the page knows the directory (tenant staff). */
  actorName?: (userId: string) => string | null;
}

/** Read-only activity log with category filter and cursor pagination. */
export function AuditScreen({ scope, actorName }: AuditTableProps) {
  const t = useT();
  const api = useApi();
  const { locale } = useTheme();
  const describe = useDescribeError();
  const [category, setCategory] = useState<string>('ALL');
  const [cursors, setCursors] = useState<string[]>([]); // cursors[i] is the cursor that opens page i+2
  const cursor = cursors.length > 0 ? cursors[cursors.length - 1] : undefined;

  const q = useQuery(() => {
    const query = {
      limit: PAGE,
      ...(category !== 'ALL' ? { category: category as (typeof CATEGORIES)[number] } : {}),
      ...(cursor ? { cursor } : {}),
    };
    return scope === 'platform' ? api.audit.listPlatform(query) : api.audit.list(query);
  }, [api, scope, category, cursor]);

  const actionLabel = (a: string) =>
    KNOWN_ACTIONS.has(a) ? t(`audit.actions.${a}` as Key) : a.toLowerCase().replace(/_/g, ' ');
  const who = (row: AuditItem) => {
    if (row.actorUserId) return actorName?.(row.actorUserId) ?? `#${row.actorUserId.slice(0, 8)}`;
    return row.actorType === 'ANONYMOUS' ? t('audit.anonymous') : t('audit.system');
  };

  const columns: Column<AuditItem>[] = [
    {
      key: 'when',
      header: t('audit.when'),
      primary: true,
      render: (r) => (
        <time dateTime={r.createdAt} title={r.createdAt}>
          {formatDateTime(r.createdAt, locale)}
        </time>
      ),
    },
    {
      key: 'action',
      header: t('audit.action'),
      render: (r) => <span className="cos-audit__action">{actionLabel(r.action)}</span>,
    },
    { key: 'who', header: t('audit.who'), render: who },
    {
      key: 'result',
      header: t('audit.result'),
      render: (r) => (
        <StatusBadge
          size="sm"
          status={OUTCOME_STATUS[r.outcome] ?? 'placed'}
          label={t(`audit.outcomes.${r.outcome}` as Key)}
        />
      ),
    },
    { key: 'ip', header: 'IP', render: (r) => <code dir="ltr">{r.ipAddress ?? '—'}</code> },
  ];

  const items = q.data?.items ?? [];
  return (
    <>
      <PageHeader title={t('audit.title')} description={t('audit.description')} module="reports" />
      <div className="cos-toolbar">
        <Select
          label={t('audit.categoryLabel')}
          value={category}
          onChange={(v) => {
            setCategory(v);
            setCursors([]);
          }}
          options={[
            { value: 'ALL', label: t('audit.allCategories') },
            ...CATEGORIES.map((c) => ({ value: c, label: t(`audit.categories.${c}` as Key) })),
          ]}
        />
      </div>
      {q.error && !q.data ? (
        <Card>
          <EmptyState
            illustration="error"
            title={describe(q.error)}
            action={
              <Button intent="search" onClick={() => void q.reload()}>
                {t('common.retry')}
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <DataTable
            caption={t('audit.tableLabel')}
            columns={columns}
            rows={items}
            rowKey={(r) => r.id}
            loading={q.loading && !q.data}
            density="compact"
            empty={
              <EmptyState
                illustration="search"
                title={category === 'ALL' ? t('audit.empty') : t('audit.emptyFiltered')}
                description={category === 'ALL' ? t('audit.emptyBody') : undefined}
              />
            }
          />
          {items.length > 0 || cursors.length > 0 ? (
            <Pager
              hasPrev={cursors.length > 0}
              hasNext={Boolean(q.data?.nextCursor)}
              onPrev={() => setCursors((c) => c.slice(0, -1))}
              onNext={() =>
                q.data?.nextCursor && setCursors((c) => [...c, q.data!.nextCursor as string])
              }
              summary={t('audit.showing', { page: cursors.length + 1 })}
            />
          ) : null}
        </>
      )}
    </>
  );
}
