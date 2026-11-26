import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import { cn } from './cn';

const controlBase =
  'w-full rounded-md border border-line bg-surface-raised px-3 text-sm text-ink placeholder:text-ink-muted/70 ' +
  'transition-[border-color,box-shadow] duration-150 outline-none ' +
  'focus:border-brand-violet focus:ring-3 focus:ring-brand-violet/20 ' +
  'aria-invalid:border-action-delete aria-invalid:ring-action-delete/20 disabled:opacity-60';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(controlBase, 'h-11', className)} {...props} />;
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea ref={ref} className={cn(controlBase, 'min-h-20 py-2.5', className)} {...props} />
  );
});

export interface FieldControlProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FieldProps {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  className?: string;
  /** Render prop so the field can wire up id and accessibility attributes. */
  children: (control: FieldControlProps) => ReactNode;
}

/** Label + control + hint/error text, with the ARIA links screen readers need. */
export function Field({ label, error, hint, className, children }: FieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <LabelPrimitive.Root htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </LabelPrimitive.Root>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': message ? messageId : undefined,
      })}
      {message ? (
        <p
          id={messageId}
          className={cn('text-xs', error ? 'font-medium text-action-delete' : 'text-ink-muted')}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
