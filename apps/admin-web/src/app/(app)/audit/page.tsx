'use client';

import { AuditScreen, useApi, useQuery, useSession } from '@cafeos/web-core/client';
import { RequirePermission } from '@/components/RequirePermission';

export default function AuditPage() {
  const api = useApi();
  const { can } = useSession();
  // Names for the "who" column come from this restaurant's own staff directory.
  const staff = useQuery(() => api.staff.list(), [api], can('staff:read'));
  const names = new Map((staff.data?.items ?? []).map((m) => [m.user.id, m.user.displayName]));
  return (
    <RequirePermission code="audit:read">
      <AuditScreen scope="tenant" actorName={(id) => names.get(id) ?? null} />
    </RequirePermission>
  );
}
