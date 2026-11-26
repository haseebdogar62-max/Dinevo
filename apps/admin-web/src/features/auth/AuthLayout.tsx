import type { ReactNode } from 'react';
import { GlassCard, LocaleControl, ThemeControl } from '@dinevo/ui';

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-end gap-3 px-4 py-3 md:px-8">
        <span className="me-auto flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="size-9 rounded-md" />
          <span className="dv-brand-text text-xl font-extrabold tracking-tight">Dinevo</span>
        </span>
        <LocaleControl />
        <ThemeControl compact />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 md:pt-16">
        <GlassCard className="w-full max-w-md p-7">
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-ink-muted">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </GlassCard>
      </main>
    </div>
  );
}

export function FormAlert({
  children,
  tone = 'error',
}: {
  children: ReactNode;
  tone?: 'error' | 'success';
}) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={
        tone === 'error'
          ? 'rounded-md border border-action-delete/30 bg-action-delete/10 px-3 py-2.5 text-sm font-medium text-action-delete'
          : 'rounded-md border border-accent-green/30 bg-accent-green/10 px-3 py-2.5 text-sm font-medium text-accent-green'
      }
    >
      {children}
    </p>
  );
}
