import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from './cn';

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  /** Hide the text label visually (still read by screen readers). */
  hideLabel?: boolean;
  disabled?: boolean;
  id?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  hideLabel = false,
  disabled,
  id,
}: SwitchProps) {
  return (
    <label
      className={cn(
        'inline-flex items-center gap-2.5 text-sm font-medium',
        disabled ? 'opacity-60' : 'cursor-pointer',
      )}
    >
      <SwitchPrimitive.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={hideLabel ? label : undefined}
        className={cn(
          'inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-violet',
          checked ? 'bg-action-save' : 'bg-ink/20',
        )}
      >
        <SwitchPrimitive.Thumb className="block size-5 rounded-full bg-white shadow transition-[margin] duration-200 data-[state=checked]:ms-5" />
      </SwitchPrimitive.Root>
      {hideLabel ? null : <span>{label}</span>}
    </label>
  );
}
