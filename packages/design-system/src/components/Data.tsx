'use client';

import type { ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { statuses, type PaletteName, type StatusName } from '@cafeos/design-tokens';
import { cx } from '../lib/cx';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useTheme } from '../theme/ThemeProvider';
import { IconButton } from './Button';
import { STATUS_ICONS } from './icons';
import { Skeleton } from './Feedback';

/* ------------------------------------------------------------ StatusBadge */

export function StatusBadge({
  status,
  size = 'md',
  label,
}: {
  status: StatusName;
  size?: 'sm' | 'md';
  label?: string;
}) {
  const { locale } = useTheme();
  const def = statuses[status];
  const Icon = STATUS_ICONS[def.icon];
  return (
    <span className={cx('cos-badge', `cos-badge--${size}`)} data-status={status}>
      {Icon ? <Icon size={size === 'sm' ? 14 : 16} aria-hidden="true" /> : null}
      <span>{label ?? def.label[locale]}</span>
    </span>
  );
}

/* ------------------------------------------------------------ ProgressBar */

export interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  gradient?: 'brand' | 'ocean' | 'sunset' | 'royal';
  showValue?: boolean;
}

/** Fill animates with transform: scaleX, so it never triggers layout. */
export function ProgressBar({
  value,
  max = 100,
  label,
  gradient = 'brand',
  showValue = true,
}: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="cos-progress" data-gradient={gradient}>
      <div className="cos-progress__head">
        <span>{label}</span>
        {showValue ? <span className="cos-progress__value">{Math.round(pct)}%</span> : null}
      </div>
      <div
        className="cos-progress__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
      >
        <div className="cos-progress__fill" style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ OrderTimeline */

export interface OrderTimelineProps {
  steps: readonly StatusName[];
  current: StatusName;
  /** Time text per step, supplied by the caller (already formatted). */
  times?: Partial<Record<StatusName, string>>;
  ariaLabel: string;
}

export function OrderTimeline({ steps, current, times, ariaLabel }: OrderTimelineProps) {
  const { locale } = useTheme();
  const idx = Math.max(0, steps.indexOf(current));
  return (
    <ol className="cos-timeline" aria-label={ariaLabel}>
      {steps.map((s, i) => {
        const def = statuses[s];
        const Icon = STATUS_ICONS[def.icon];
        const state = i < idx ? 'done' : i === idx ? 'current' : 'todo';
        return (
          <li
            key={s}
            className="cos-timeline__step"
            data-state={state}
            data-status={s}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className="cos-timeline__dot">
              {state === 'done' ? (
                <Check size={16} aria-hidden="true" />
              ) : Icon ? (
                <Icon size={16} aria-hidden="true" />
              ) : null}
            </span>
            <span className="cos-timeline__label">{def.label[locale]}</span>
            {times?.[s] ? <span className="cos-timeline__time">{times[s]}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ Chart */

export interface ChartSeries {
  key: string;
  label: string;
  color: PaletteName;
}
export interface ChartProps {
  type: 'area' | 'bar' | 'line';
  data: Array<Record<string, string | number>>;
  xKey: string;
  series: ChartSeries[];
  ariaLabel: string;
  height?: number;
  formatValue?: (n: number) => string;
  /** Shown instead of the chart when there is no data. Charts never draw invented numbers. */
  empty: ReactNode;
}

const AXIS = { fontSize: 12, fill: 'var(--cos-text-muted)' } as const;

export function Chart({
  type,
  data,
  xKey,
  series,
  ariaLabel,
  height = 260,
  formatValue,
  empty,
}: ChartProps) {
  const reduced = useReducedMotion();
  const { locale, dir } = useTheme();
  const fmt =
    formatValue ??
    ((n: number) => new Intl.NumberFormat(locale === 'ur' ? 'ur-PK-u-nu-latn' : 'en').format(n));
  const anim = {
    isAnimationActive: !reduced,
    animationDuration: 800,
    animationEasing: 'ease-out' as const,
  };
  // The drawing is aria-hidden (the sr-only table below is the accessible version), so recharts' focusable layer is off.
  const common = {
    data,
    accessibilityLayer: false,
    margin: { top: 8, right: 8, bottom: 0, left: 0 },
  };
  const grid = <CartesianGrid stroke="var(--cos-border)" strokeDasharray="3 4" vertical={false} />;
  const x = (
    <XAxis
      dataKey={xKey}
      tick={AXIS}
      tickLine={false}
      padding={{ left: 12, right: 12 }}
      axisLine={{ stroke: 'var(--cos-border)' }}
      reversed={dir === 'rtl'}
    />
  );
  const y = (
    <YAxis
      tick={AXIS}
      tickLine={false}
      axisLine={false}
      width={44}
      tickFormatter={fmt}
      orientation={dir === 'rtl' ? 'right' : 'left'}
    />
  );
  const tip = (
    <Tooltip
      formatter={(v) => fmt(Number(v))}
      contentStyle={{
        background: 'var(--cos-overlay)',
        border: '1px solid var(--cos-border)',
        borderRadius: 12,
        color: 'var(--cos-text)',
        boxShadow: 'var(--cos-shadow-2)',
      }}
      labelStyle={{ color: 'var(--cos-text-2)', fontWeight: 600 }}
      cursor={{ stroke: 'var(--cos-border-strong)', strokeDasharray: '3 3' }}
    />
  );

  const renderBody = () => {
    if (type === 'bar') {
      return (
        <BarChart {...common} barCategoryGap="28%">
          {grid}
          {x}
          {y}
          {tip}
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={`var(--cos-${s.color})`}
              radius={[8, 8, 0, 0]}
              {...anim}
            />
          ))}
        </BarChart>
      );
    }
    if (type === 'line') {
      return (
        <LineChart {...common}>
          {grid}
          {x}
          {y}
          {tip}
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={`var(--cos-${s.color})`}
              strokeWidth={3}
              dot={false}
              activeDot={{ r: 5 }}
              {...anim}
            />
          ))}
        </LineChart>
      );
    }
    return (
      <AreaChart {...common}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`cos-area-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: `var(--cos-${s.color})`, stopOpacity: 0.45 }} />
              <stop
                offset="100%"
                style={{ stopColor: `var(--cos-${s.color})`, stopOpacity: 0.02 }}
              />
            </linearGradient>
          ))}
        </defs>
        {grid}
        {x}
        {y}
        {tip}
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={`var(--cos-${s.color})`}
            strokeWidth={3}
            fill={`url(#cos-area-${s.key})`}
            {...anim}
          />
        ))}
      </AreaChart>
    );
  };
  const body = renderBody();

  if (data.length === 0) return <div className="cos-chart cos-chart--empty">{empty}</div>;
  return (
    <figure className="cos-chart" aria-label={ariaLabel}>
      <div style={{ blockSize: height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {body}
        </ResponsiveContainer>
      </div>
      {/* Text alternative for screen readers. */}
      <table className="cos-sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">{xKey}</th>
            {series.map((s) => (
              <th key={s.key} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>
              <th scope="row">{String(row[xKey])}</th>
              {series.map((s) => (
                <td key={s.key}>{fmt(Number(row[s.key] ?? 0))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* -------------------------------------------------------------- DataTable */

export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'start' | 'end' | 'center';
  render?: (row: T) => ReactNode;
  /** Sort value for client-side sorting. */
  value?: (row: T) => string | number | null;
  /** Used as the card title in mobile card mode. Exactly one column should set it. */
  primary?: boolean;
  width?: string;
}
export interface SortState {
  key: string;
  dir: 'asc' | 'desc';
}

export function sortRows<T>(
  rows: readonly T[],
  columns: readonly Column<T>[],
  sort: SortState | null,
): T[] {
  if (!sort) return [...rows];
  const col = columns.find((c) => c.key === sort.key);
  const get = col?.value;
  if (!get) return [...rows];
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = get(a);
    const vb = get(b);
    if (va === vb) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    return (
      (typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va).localeCompare(String(vb))) * sign
    );
  });
}

export interface DataTableProps<T> {
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  /** Accessible table name (visually hidden). */
  caption: string;
  sort?: SortState | null;
  onSortChange?: (s: SortState | null) => void;
  density?: 'comfortable' | 'compact';
  loading?: boolean;
  skeletonRows?: number;
  /** Rendered when there are no rows. Provide a designed EmptyState. */
  empty: ReactNode;
  rowActions?: (row: T) => ReactNode;
  actionsHeader?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  sort = null,
  onSortChange,
  density = 'comfortable',
  loading,
  skeletonRows = 5,
  empty,
  rowActions,
  actionsHeader,
  className,
}: DataTableProps<T>) {
  const { t } = useTheme();
  const primary = columns.find((c) => c.primary) ?? columns[0];
  const nextSort = (key: string): SortState | null => {
    if (!sort || sort.key !== key) return { key, dir: 'asc' };
    return sort.dir === 'asc' ? { key, dir: 'desc' } : null;
  };

  const cellFor = (c: Column<T>, row: T) =>
    c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? '');
  if (!loading && rows.length === 0)
    return <div className={cx('cos-tablewrap', className)}>{empty}</div>;

  return (
    <div className={cx('cos-tablewrap', className)} data-density={density}>
      {/* A scrollable area must be reachable by keyboard (WCAG 2.1.1; axe: scrollable-region-focusable), so it is focusable on purpose. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="cos-tablescroll" role="region" aria-label={caption} tabIndex={0}>
        <table className="cos-table">
          <caption className="cos-sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key ? sort.dir : null;
                const SortIcon =
                  active === 'asc' ? ArrowUp : active === 'desc' ? ArrowDown : ArrowUpDown;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    data-align={c.align}
                    style={{ inlineSize: c.width }}
                    aria-sort={
                      active
                        ? active === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : c.sortable
                          ? 'none'
                          : undefined
                    }
                  >
                    {c.sortable && onSortChange ? (
                      <button
                        type="button"
                        className="cos-th-sort"
                        onClick={() => onSortChange(nextSort(c.key))}
                        aria-label={`${c.header}: ${active === 'asc' ? t.sortDescending : t.sortAscending}`}
                      >
                        <span>{c.header}</span>
                        <SortIcon size={14} aria-hidden="true" />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
              {rowActions ? (
                <th scope="col" data-align="end">
                  {actionsHeader ?? <span className="cos-sr-only">Actions</span>}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: skeletonRows }, (_, i) => (
                  <tr key={`s${i}`} aria-hidden="true">
                    {columns.map((c) => (
                      <td key={c.key}>
                        <Skeleton variant="text" width={i % 2 ? '70%' : '90%'} />
                      </td>
                    ))}
                    {rowActions ? <td /> : null}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr key={rowKey(row)}>
                    {columns.map((c) => (
                      <td key={c.key} data-align={c.align}>
                        {cellFor(c, row)}
                      </td>
                    ))}
                    {rowActions ? (
                      <td data-align="end">
                        <div className="cos-rowactions">{rowActions(row)}</div>
                      </td>
                    ) : null}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: the same rows as cards. CSS shows one of the two views. */}
      <ul className="cos-cardlist" aria-label={caption}>
        {loading
          ? Array.from({ length: Math.min(skeletonRows, 3) }, (_, i) => (
              <li key={`c${i}`} className="cos-cardlist__item" aria-hidden="true">
                <Skeleton variant="text" width="60%" />
                <Skeleton variant="text" width="90%" />
              </li>
            ))
          : rows.map((row) => (
              <li key={rowKey(row)} className="cos-cardlist__item">
                {primary ? (
                  <div className="cos-cardlist__title">{cellFor(primary, row)}</div>
                ) : null}
                <dl className="cos-cardlist__fields">
                  {columns
                    .filter((c) => c !== primary)
                    .map((c) => (
                      <div key={c.key} className="cos-cardlist__field">
                        <dt>{c.header}</dt>
                        <dd>{cellFor(c, row)}</dd>
                      </div>
                    ))}
                </dl>
                {rowActions ? <div className="cos-rowactions">{rowActions(row)}</div> : null}
              </li>
            ))}
      </ul>
    </div>
  );
}

export interface PagerProps {
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  summary?: string;
}

export function Pager({ hasPrev, hasNext, onPrev, onNext, summary }: PagerProps) {
  const { t, dir } = useTheme();
  const Prev = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const Next = dir === 'rtl' ? ChevronLeft : ChevronRight;
  return (
    <nav className="cos-pager" aria-label={summary ?? t.next}>
      {summary ? <span className="cos-pager__summary">{summary}</span> : <span />}
      <div className="cos-pager__buttons">
        <IconButton
          intent="dashboard"
          icon={<Prev size={20} />}
          label={t.previous}
          onClick={onPrev}
          disabled={!hasPrev}
        />
        <IconButton
          intent="dashboard"
          icon={<Next size={20} />}
          label={t.next}
          onClick={onNext}
          disabled={!hasNext}
        />
      </div>
    </nav>
  );
}
