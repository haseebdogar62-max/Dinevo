import type { HTMLAttributes, ReactNode } from 'react';
import { Toaster as SonnerToaster } from 'sonner';
import { Loader2 } from 'lucide-react';
import { directionOf } from '@dinevo/shared-types';
import { cn } from './cn';
import { usePreferences } from './preferences';
import { useResolvedTheme } from './PreferencesProvider';

export { toast } from 'sonner';

export function Toaster() {
  const theme = useResolvedTheme();
  const locale = usePreferences((state) => state.locale);
  return (
    <SonnerToaster
      theme={theme}
      dir={directionOf[locale]}
      position="bottom-right"
      richColors
      closeButton
    />
  );
}

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div aria-hidden className={cn('animate-pulse rounded-md bg-ink/10', className)} {...props} />
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-4 animate-spin', className)} aria-hidden />;
}

const badgeTones = {
  green: 'bg-accent-green/15 text-accent-green',
  red: 'bg-accent-red/15 text-accent-red',
  orange: 'bg-accent-orange/15 text-accent-orange',
  violet: 'bg-brand-violet/15 text-brand-violet dark:text-brand-purple',
  grey: 'bg-ink/10 text-ink-muted',
} as const;

export function Badge({ tone, children }: { tone: keyof typeof badgeTones; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        badgeTones[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Friendly empty or error state with an optional action. */
export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text?: string | undefined;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="mb-2 rounded-full bg-brand-violet/10 p-4 text-brand-violet dark:text-brand-purple">
        {icon}
      </div>
      <p className="text-lg font-bold">{title}</p>
      {text ? <p className="max-w-md text-sm text-ink-muted">{text}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
