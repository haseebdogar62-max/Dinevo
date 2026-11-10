import type { ReactNode } from 'react';
import { cn } from './cn';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
  /** Show only icons (labels stay available to screen readers). */
  compact?: boolean;
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  compact = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-md border border-line bg-surface p-1"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.label}
            onClick={() => {
              onChange(option.value);
            }}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium transition-colors duration-200',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-violet',
              selected ? 'bg-brand-violet text-white shadow-sm' : 'text-ink-muted hover:text-ink',
            )}
          >
            {option.icon}
            <span className={cn(compact && option.icon ? 'sr-only' : undefined)}>
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
