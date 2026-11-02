'use client';

import { useId, type ReactNode } from 'react';
import { cx } from '../lib/cx';

export type IllustrationName =
  'orders' | 'menu' | 'search' | 'staff' | 'branches' | 'security' | 'error' | 'generic';

/** Original CafeOS illustrations, drawn as SVG from the design tokens. No stock art, no emoji. */
export function Illustration({
  name,
  size = 168,
  className,
}: {
  name: IllustrationName;
  size?: number;
  className?: string;
}) {
  const g = useId();
  return (
    <svg
      className={cx('cos-ill', className)}
      width={size}
      height={(size * 140) / 200}
      viewBox="0 0 200 140"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="cos-ill__stop-a" />
          <stop offset="1" className="cos-ill__stop-b" />
        </linearGradient>
      </defs>
      <circle className="cos-ill__soft" cx="100" cy="72" r="58" />
      <circle className="cos-ill__dot-b" cx="34" cy="38" r="5" />
      <circle className="cos-ill__dot-c" cx="170" cy="30" r="4" />
      <circle className="cos-ill__dot-a" cx="164" cy="112" r="6" />
      {name === 'orders' && (
        <g>
          <path
            className="cos-ill__paper"
            d="M62 24h76a6 6 0 0 1 6 6v82l-10-7-10 7-10-7-10 7-10-7-10 7-10-7-10 7V30a6 6 0 0 1 6-6Z"
          />
          <rect className="cos-ill__line" x="74" y="42" width="52" height="6" rx="3" />
          <rect className="cos-ill__line" x="74" y="58" width="40" height="6" rx="3" />
          <rect className="cos-ill__line" x="74" y="74" width="48" height="6" rx="3" />
          <circle cx="132" cy="92" r="17" fill={`url(#${g})`} />
          <path
            d="m124.5 92 5 5 9-10"
            style={{ stroke: 'var(--cos-light)' }}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      {name === 'menu' && (
        <g>
          <ellipse className="cos-ill__paper" cx="100" cy="104" rx="52" ry="9" />
          <path d="M52 100a48 44 0 0 1 96 0Z" fill={`url(#${g})`} />
          <circle className="cos-ill__paper" cx="100" cy="54" r="6" />
          <path
            className="cos-ill__steam"
            d="M84 38c-6-7 6-11 0-18M100 36c-6-7 6-11 0-18M116 38c-6-7 6-11 0-18"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      )}
      {name === 'search' && (
        <g>
          <circle
            className="cos-ill__paper"
            cx="92"
            cy="64"
            r="34"
            strokeWidth="10"
            stroke={`url(#${g})`}
          />
          <path d="m118 90 28 28" stroke={`url(#${g})`} strokeWidth="12" strokeLinecap="round" />
          <path
            className="cos-ill__line"
            d="M78 56h28M78 70h18"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>
      )}
      {name === 'staff' && (
        <g>
          <circle cx="84" cy="52" r="15" fill={`url(#${g})`} />
          <path d="M56 104a28 28 0 0 1 56 0Z" fill={`url(#${g})`} />
          <circle className="cos-ill__paper" cx="124" cy="60" r="13" />
          <path className="cos-ill__paper" d="M100 108a24 24 0 0 1 48 0Z" />
          <rect className="cos-ill__dot-c" x="116" y="86" width="16" height="6" rx="3" />
        </g>
      )}
      {name === 'branches' && (
        <g>
          <path className="cos-ill__paper" d="M56 56h88v56a4 4 0 0 1-4 4H60a4 4 0 0 1-4-4V56Z" />
          <path
            d="M52 56 60 32h80l8 24c0 7-6 11-12 11s-12-4-12-11c0 7-6 11-12 11s-12-4-12-11c0 7-6 11-12 11s-12-4-12-11c0 7-6 11-12 11s-12-4-12-11Z"
            fill={`url(#${g})`}
          />
          <rect className="cos-ill__line" x="88" y="80" width="24" height="36" rx="4" />
          <rect className="cos-ill__line" x="64" y="80" width="16" height="16" rx="3" />
          <rect className="cos-ill__line" x="120" y="80" width="16" height="16" rx="3" />
        </g>
      )}
      {name === 'security' && (
        <g>
          <path
            d="M100 22 142 38v30c0 27-17 44-42 54-25-10-42-27-42-54V38l42-16Z"
            fill={`url(#${g})`}
          />
          <circle cx="100" cy="68" r="10" style={{ fill: 'var(--cos-light)' }} />
          <path d="M96 74h8l3 16H93l3-16Z" style={{ fill: 'var(--cos-light)' }} />
        </g>
      )}
      {name === 'error' && (
        <g>
          <path
            className="cos-ill__paper"
            d="M100 28 150 112H50L100 28Z"
            strokeWidth="8"
            strokeLinejoin="round"
            stroke={`url(#${g})`}
          />
          <path d="M100 58v26" stroke={`url(#${g})`} strokeWidth="9" strokeLinecap="round" />
          <circle cx="100" cy="98" r="5.5" fill={`url(#${g})`} />
        </g>
      )}
      {name === 'generic' && (
        <g>
          <path
            className="cos-ill__paper"
            d="M50 74 64 36a6 6 0 0 1 6-4h60a6 6 0 0 1 6 4l14 38v34a6 6 0 0 1-6 6H56a6 6 0 0 1-6-6V74Z"
          />
          <path
            d="M50 74h34l6 14h20l6-14h34"
            stroke={`url(#${g})`}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}

export interface EmptyStateProps {
  illustration?: IllustrationName;
  title: string;
  description?: string;
  /** Usually a Button. An empty state must offer the next step when there is one. */
  action?: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
}

export function EmptyState({
  illustration = 'generic',
  title,
  description,
  action,
  className,
  headingLevel = 3,
}: EmptyStateProps) {
  const H = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className={cx('cos-empty', className)}>
      <Illustration name={illustration} />
      <H className="cos-empty__title">{title}</H>
      {description ? <p className="cos-empty__desc">{description}</p> : null}
      {action ? <div className="cos-empty__action">{action}</div> : null}
    </div>
  );
}

/** CafeOS mark: a steaming cup on a brand-gradient tile. */
export function CafeOSMark({ size = 40, className }: { size?: number; className?: string }) {
  const g = useId();
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--cos-purple)" />
          <stop offset="1" stopColor="var(--cos-pink)" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill={`url(#${g})`} />
      <path
        d="M13 22h18v6a9 9 0 0 1-9 9h0a9 9 0 0 1-9-9v-6Z"
        style={{ fill: 'var(--cos-light)' }}
      />
      <path
        d="M31 24h2.5a3.5 3.5 0 0 1 0 7H30"
        style={{ stroke: 'var(--cos-light)' }}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M18 17c-2-2.4 2-3.6 0-6M24 17c-2-2.4 2-3.6 0-6"
        style={{ stroke: 'var(--cos-light)' }}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity=".85"
      />
    </svg>
  );
}

export function CafeOSLogo({
  size = 40,
  showWordmark = true,
  suffix,
  className,
}: {
  size?: number;
  showWordmark?: boolean;
  suffix?: string;
  className?: string;
}) {
  return (
    <span className={cx('cos-logo', className)}>
      <CafeOSMark size={size} />
      {showWordmark ? (
        <span className="cos-logo__word">
          CafeOS{suffix ? <span className="cos-logo__suffix"> {suffix}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
