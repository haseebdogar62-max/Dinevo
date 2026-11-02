import type { Metadata } from 'next';
import { ResetPasswordScreen } from '@cafeos/web-core/client';

export const metadata: Metadata = { title: 'Accept invitation' };

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <ResetPasswordScreen
      app="super"
      mode="invite"
      token={typeof token === 'string' ? token : undefined}
    />
  );
}
