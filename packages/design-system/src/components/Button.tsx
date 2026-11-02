'use client';

import { type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { GradientName, Intent } from '@cafeos/design-tokens';
import { cx } from '../lib/cx';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useTheme } from '../theme/ThemeProvider';
import { Spinner } from './Spinner';

type ClickHandler = (event: MouseEvent<HTMLElement>) => void;

/**
 * A button must do something: a click handler, a link, or a form submit.
 * The union makes a dead button a compile error.
 */
export type ButtonAction =
  | { onClick: ClickHandler; href?: undefined; type?: 'button' | 'submit' }
  | { href: string; onClick?: ClickHandler; type?: undefined }
  | { type: 'submit'; onClick?: ClickHandler; href?: undefined };

interface ButtonBase {
  children?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  iconEnd?: ReactNode;
  fullWidth?: boolean;
  className?: string;
  style?: CSSProperties;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-expanded'?: boolean;
  'aria-haspopup'?: 'menu' | 'listbox' | 'dialog';
  'data-autofocus'?: boolean;
  form?: string;
  title?: string;
}

/** Intent is required and has no default: the colour always carries the meaning of the action. */
export type ButtonProps = ButtonBase & ButtonAction & { intent: Intent; gradient?: undefined };
export type GradientButtonProps = ButtonBase &
  ButtonAction & { gradient: GradientName; intent?: undefined };

function useRipple(disabled: boolean) {
  const reduced = useReducedMotion();
  return (e: PointerEvent<HTMLElement>) => {
    if (disabled || reduced) return;
    const host = e.currentTarget;
    const rect = host.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const span = document.createElement('span');
    span.className = 'cos-ripple';
    span.setAttribute('aria-hidden', 'true');
    span.style.width = span.style.height = `${size}px`;
    span.style.insetInlineStart = `${e.clientX - rect.left - size / 2}px`;
    span.style.insetBlockStart = `${e.clientY - rect.top - size / 2}px`;
    host.appendChild(span);
    span.addEventListener('animationend', () => span.remove(), { once: true });
    window.setTimeout(() => span.remove(), 600);
  };
}

function ButtonImpl(
  props: ButtonBase & ButtonAction & { intent?: Intent; gradient?: GradientName },
) {
  const {
    intent,
    gradient,
    size = 'md',
    loading = false,
    disabled = false,
    icon,
    iconEnd,
    fullWidth,
    className,
    style,
    children,
    href,
    onClick,
    type,
    ...rest
  } = props;
  const { Link } = useTheme();
  const ripple = useRipple(disabled || loading);
  const inert = disabled || loading;
  const cls = cx(
    'cos-btn',
    `cos-btn--${size}`,
    gradient ? 'cos-btn--gradient' : undefined,
    fullWidth && 'cos-btn--block',
    className,
  );
  const lead = loading ? <Spinner size={size === 'lg' ? 22 : 18} label="" /> : icon;
  const body = (
    <>
      {lead ? <span className="cos-btn__icon">{lead}</span> : null}
      {children !== undefined && children !== null ? (
        <span className="cos-btn__label">{children}</span>
      ) : null}
      {iconEnd && !loading ? (
        <span className="cos-btn__icon cos-btn__icon--end">{iconEnd}</span>
      ) : null}
    </>
  );
  const dataProps = {
    'data-intent': intent,
    'data-gradient': gradient,
    'data-loading': loading ? 'true' : undefined,
  };
  const guard = (e: MouseEvent<HTMLElement>) => {
    if (inert) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };

  if (href !== undefined) {
    return (
      <Link
        {...dataProps}
        className={cls}
        style={style}
        href={inert ? '#' : href}
        aria-disabled={inert || undefined}
        aria-busy={loading || undefined}
        tabIndex={inert ? -1 : undefined}
        onPointerDown={ripple}
        onClick={guard}
        {...rest}
      >
        {body}
      </Link>
    );
  }
  return (
    <button
      {...dataProps}
      className={cls}
      style={style}
      type={type ?? 'button'}
      disabled={disabled}
      aria-busy={loading || undefined}
      onPointerDown={ripple}
      onClick={guard}
      {...rest}
    >
      {body}
    </button>
  );
}

export function Button(props: ButtonProps) {
  return <ButtonImpl {...props} />;
}

/** Hero call-to-action for entry points that have no action colour (Sign in, Get started, Continue). */
export function GradientButton(props: GradientButtonProps) {
  return <ButtonImpl {...props} />;
}

export type IconButtonProps = Omit<ButtonProps, 'children' | 'iconEnd' | 'fullWidth' | 'icon'> & {
  icon: ReactNode;
  /** Required: icon-only controls need an accessible name. */
  label: string;
  variant?: 'solid' | 'ghost';
};

export function IconButton({
  icon,
  label,
  variant = 'ghost',
  size = 'md',
  className,
  ...rest
}: IconButtonProps) {
  return (
    <ButtonImpl
      {...(rest as ButtonBase & ButtonAction & { intent: Intent })}
      size={size}
      aria-label={label}
      title={label}
      className={cx('cos-iconbtn', `cos-iconbtn--${variant}`, className)}
      icon={icon}
    />
  );
}

export type FabProps = Omit<ButtonProps, 'fullWidth' | 'iconEnd' | 'size' | 'icon' | 'children'> & {
  icon: ReactNode;
  label: string;
  /** Show the label next to the icon (extended FAB). */
  extended?: boolean;
};

export function Fab({ icon, label, extended = false, className, ...rest }: FabProps) {
  return (
    <ButtonImpl
      {...(rest as ButtonBase & ButtonAction & { intent: Intent })}
      size="lg"
      aria-label={extended ? undefined : label}
      className={cx('cos-fab', extended && 'cos-fab--extended', className)}
      icon={icon}
    >
      {extended ? label : undefined}
    </ButtonImpl>
  );
}
