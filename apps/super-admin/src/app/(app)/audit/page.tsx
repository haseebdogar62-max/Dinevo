'use client';

import { AuditScreen } from '@cafeos/web-core/client';
import { RequirePermission } from '@/components/RequirePermission';

export default function PlatformAuditPage() {
  return (
    <RequirePermission code="platform:audit_read">
      <AuditScreen scope="platform" />
    </RequirePermission>
  );
}
