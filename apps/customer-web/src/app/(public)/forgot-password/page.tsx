import type { Metadata } from 'next';
import { ForgotPasswordScreen } from '@cafeos/web-core/client';

export const metadata: Metadata = { title: 'Reset password' };

export default function ForgotPasswordPage() {
  return <ForgotPasswordScreen app="customer" />;
}
