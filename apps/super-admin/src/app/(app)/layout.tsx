import type { ReactNode } from 'react';
import { AuthedProviders } from '@cafeos/web-core/client';
import { SuperShell } from '@/components/SuperShell';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AuthedProviders>
      <SuperShell>{children}</SuperShell>
    </AuthedProviders>
  );
}
