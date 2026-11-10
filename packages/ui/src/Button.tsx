import type { ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap',
    'transition-[transform,box-shadow,filter] duration-200 ease-out',
    'hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0 active:brightness-95',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-violet',
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        brand:
          'bg-linear-to-r from-brand-violet via-brand-purple to-brand-pink text-white hover:shadow-[0_10px_28px_-10px_var(--color-brand-violet)]',
        ghost: 'bg-transparent text-ink hover:bg-ink/8 hover:translate-y-0',
        save: 'bg-action-save text-on-action-save hover:shadow-[0_10px_28px_-10px_var(--color-action-save)]',
        add: 'bg-action-add text-on-action-add hover:shadow-[0_10px_28px_-10px_var(--color-action-add)]',
        edit: 'bg-action-edit text-on-action-edit hover:shadow-[0_10px_28px_-10px_var(--color-action-edit)]',
        delete:
          'bg-action-delete text-on-action-delete hover:shadow-[0_10px_28px_-10px_var(--color-action-delete)]',
        print:
          'bg-action-print text-on-action-print hover:shadow-[0_10px_28px_-10px_var(--color-action-print)]',
        search:
          'bg-action-search text-on-action-search hover:shadow-[0_10px_28px_-10px_var(--color-action-search)]',
        export:
          'bg-action-export text-on-action-export hover:shadow-[0_10px_28px_-10px_var(--color-action-export)]',
        cancel:
          'bg-action-cancel text-on-action-cancel hover:shadow-[0_10px_28px_-10px_var(--color-action-cancel)]',
        approve:
          'bg-action-approve text-on-action-approve hover:shadow-[0_10px_28px_-10px_var(--color-action-approve)]',
      },
      size: {
        sm: 'h-9 px-3 text-sm',
        md: 'h-11 px-4 text-sm',
        icon: 'size-10',
      },
    },
    defaultVariants: { variant: 'brand', size: 'md' },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render the child element (for example a link) with button styling. */
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      {...(asChild ? {} : { type: 'button' as const })}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
