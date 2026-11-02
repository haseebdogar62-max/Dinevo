'use client';

import { cx } from '../lib/cx';
import { useTheme } from '../theme/ThemeProvider';

export interface SpinnerProps {
  size?: number;
  className?: string;
  /** Accessible name. Defaults to the localised "Loading". Pass "" when a parent already announces loading. */
  label?: string;
}

export function Spinner({ size = 20, className, label }: SpinnerProps) {
  const { t } = useTheme();
  const name = label ?? t.loading;
  return (
    <svg
      className={cx('cos-spinner', className)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role={name ? 'status' : undefined}
      aria-label={name || undefined}
      aria-hidden={name ? undefined : true}
    >
      <circle className="cos-spinner__track" cx="12" cy="12" r="9" strokeWidth="3" />
      <circle
        className="cos-spinner__arc"
        cx="12"
        cy="12"
        r="9"
        strokeWidth="3"
        strokeLinecap="round"
        pathLength="100"
      />
    </svg>
  );
}
