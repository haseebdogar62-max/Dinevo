import type { ReactNode } from 'react';
import { AuthedProviders } from '@cafeos/web-core/client';
import { AdminShell } from '@/components/AdminShell';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AuthedProviders>
      <AdminShell>{children}</AdminShell>
    </AuthedProviders>
  );
}
