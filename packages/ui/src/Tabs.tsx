import type { ReactNode } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from './cn';

interface TabsProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  tabs: readonly { value: T; label: string; count?: number | undefined }[];
  label: string;
  children: ReactNode;
}

export function Tabs<T extends string>({
  value,
  onValueChange,
  tabs,
  label,
  children,
}: TabsProps<T>) {
  return (
    <TabsPrimitive.Root
      value={value}
      onValueChange={(next) => {
        onValueChange(next as T);
      }}
    >
      <TabsPrimitive.List
        aria-label={label}
        className="inline-flex gap-1 rounded-md border border-line bg-surface p-1"
      >
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.value}
            value={tab.value}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-sm px-4 text-sm font-semibold text-ink-muted transition-colors',
              'hover:text-ink focus-visible:outline-2 focus-visible:outline-brand-violet',
              'data-[state=active]:bg-brand-violet data-[state=active]:text-white',
            )}
          >
            {tab.label}
            {tab.count === undefined ? null : (
              <span className="rounded-full bg-ink/10 px-2 text-xs tabular-nums">{tab.count}</span>
            )}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {children}
    </TabsPrimitive.Root>
  );
}

export const TabPanel = TabsPrimitive.Content;
