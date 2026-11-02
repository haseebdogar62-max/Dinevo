import type { Metadata } from 'next';
import { LoginScreen } from '@cafeos/web-core/client';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <LoginScreen app="admin" next={typeof next === 'string' ? next : undefined} />;
}
