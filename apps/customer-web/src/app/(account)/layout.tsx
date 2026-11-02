import type { ReactNode } from 'react';
import { AuthedProviders } from '@cafeos/web-core/client';
import { SiteHeader } from '@/components/SiteHeader';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <AuthedProviders>
      <SiteHeader signedIn />
      <main id="main" className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {children}
      </main>
    </AuthedProviders>
  );
}
