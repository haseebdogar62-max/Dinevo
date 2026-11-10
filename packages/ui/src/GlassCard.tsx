import type { HTMLAttributes } from 'react';
import { cn } from './cn';

export function GlassCard({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('dv-glass rounded-lg p-5', className)} {...props} />;
}
