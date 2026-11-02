'use client';

import type { ReactNode } from 'react';
import { Button, EmptyState } from '@cafeos/design-system';
import { PageLoader } from '@cafeos/design-system';
import { useSession } from '@cafeos/web-core/client';
import { useAppT } from '@/messages';

/** Shows a friendly page instead of a blank screen when the role lacks a permission. The API still enforces it. */
export function RequirePermission({ code, children }: { code: string; children: ReactNode }) {
  const t = useAppT();
  const { can, status } = useSession();
  if (status === 'loading') return <PageLoader />;
  if (!can(code)) {
    return (
      <EmptyState
        illustration="security"
        headingLevel={2}
        title={t('noAccess.title')}
        description={t('noAccess.body')}
        action={
          <Button intent="dashboard" href="/">
            {t('noAccess.home')}
          </Button>
        }
      />
    );
  }
  return <>{children}</>;
}
