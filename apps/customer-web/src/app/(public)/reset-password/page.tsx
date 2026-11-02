import type { Metadata } from 'next';
import { ResetPasswordScreen } from '@cafeos/web-core/client';

export const metadata: Metadata = { title: 'Choose a new password' };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <ResetPasswordScreen
      app="customer"
      mode="reset"
      token={typeof token === 'string' ? token : undefined}
    />
  );
}
