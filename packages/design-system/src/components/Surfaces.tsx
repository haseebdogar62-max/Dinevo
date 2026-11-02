'use client';

import type { ElementType, HTMLAttributes, ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { GradientName, ModuleName } from '@cafeos/design-tokens';
import { cx } from '../lib/cx';
import { useCountUp } from '../hooks/useCountUp';
import { useTheme } from '../theme/ThemeProvider';
import { Skeleton } from './Feedback';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  /** Lifts on hover. Only for cards that are themselves a link or button target. */
  interactive?: boolean;
  padding?: 'none' | 'md' | 'lg';
}

export function Card({
  as: Tag = 'div',
  interactive,
  padding = 'md',
  className,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cx(
        'cos-card',
        `cos-card--pad-${padding}`,
        interactive && 'cos-card--interactive',
        className,
      )}
      {...rest}
    />
  );
}

/** Translucent card for use over a gradient. A solid fallback is applied where backdrop blur is unsupported. */
export function GlassCard({
  as: Tag = 'div',
  className,
  ...rest
}: Omit<CardProps, 'interactive' | 'padding'>) {
  return <Tag className={cx('cos-glass', className)} {...rest} />;
}

export interface GradientHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  gradient?: GradientName;
  actions?: ReactNode;
  children?: ReactNode;
  headingLevel?: 1 | 2;
  className?: string;
}

export function GradientHeader({
  title,
  subtitle,
  gradient = 'brand',
  actions,
  children,
  headingLevel = 1,
  className,
}: GradientHeaderProps) {
  const H = headingLevel === 1 ? 'h1' : 'h2';
  return (
    <header className={cx('cos-gradhead', className)} data-gradient={gradient}>
      <span className="cos-gradhead__orb cos-gradhead__orb--a" aria-hidden="true" />
      <span className="cos-gradhead__orb cos-gradhead__orb--b" aria-hidden="true" />
      <div className="cos-gradhead__row">
        <div className="cos-gradhead__text">
          <H className="cos-gradhead__title">{title}</H>
          {subtitle ? <p className="cos-gradhead__subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="cos-gradhead__actions">{actions}</div> : null}
      </div>
      {children ? <div className="cos-gradhead__body">{children}</div> : null}
    </header>
  );
}

export interface StatCardProps {
  label: string;
  /** `null` means there is no data yet: the card shows an em dash and the hint, never an invented number. */
  value: number | string | null;
  icon: ReactNode;
  module: ModuleName;
  /** Percentage change versus the previous period. Omit when it cannot be computed. */
  trend?: { value: number; label: string };
  hint?: string;
  loading?: boolean;
  format?: (n: number) => string;
  className?: string;
}

function CountValue({ value, format }: { value: number; format?: (n: number) => string }) {
  const { locale } = useTheme();
  const shown = useCountUp(value);
  const fmt =
    format ??
    ((n: number) =>
      new Intl.NumberFormat(locale === 'ur' ? 'ur-PK-u-nu-latn' : 'en').format(Math.round(n)));
  // The count-up text is hidden from screen readers; they read the final value once.
  return (
    <span className="cos-stat__value">
      <span aria-hidden="true">{fmt(shown)}</span>
      <span className="cos-sr-only">{fmt(value)}</span>
    </span>
  );
}

export function StatCard({
  label,
  value,
  icon,
  module,
  trend,
  hint,
  loading,
  format,
  className,
}: StatCardProps) {
  const dir = trend ? (trend.value > 0 ? 'up' : trend.value < 0 ? 'down' : 'flat') : null;
  const TrendIcon = dir === 'up' ? ArrowUpRight : dir === 'down' ? ArrowDownRight : Minus;
  return (
    <section
      className={cx('cos-card cos-card--pad-md cos-stat', className)}
      data-module={module}
      aria-busy={loading || undefined}
    >
      <div className="cos-stat__top">
        <span className="cos-stat__label">{label}</span>
        <span className="cos-chip" aria-hidden="true">
          {icon}
        </span>
      </div>
      {loading ? (
        <Skeleton width="60%" height={32} />
      ) : value === null ? (
        <span className="cos-stat__value cos-stat__value--empty">
          <span aria-hidden="true">—</span>
          <span className="cos-sr-only">{hint ?? '—'}</span>
        </span>
      ) : typeof value === 'number' ? (
        <CountValue value={value} format={format} />
      ) : (
        <span className="cos-stat__value">{value}</span>
      )}
      {trend && dir ? (
        <span className="cos-stat__trend" data-trend={dir}>
          <TrendIcon size={16} aria-hidden="true" />
          <span>
            {trend.value > 0 ? '+' : ''}
            {trend.value}% <span className="cos-stat__trend-label">{trend.label}</span>
          </span>
        </span>
      ) : hint ? (
        <span className="cos-stat__hint">{hint}</span>
      ) : null}
    </section>
  );
}
