'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import type { Intent } from '@cafeos/design-tokens';
import { cx } from '../lib/cx';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { usePresence } from '../hooks/usePresence';
import { useTheme } from '../theme/ThemeProvider';
import { Button, IconButton } from './Button';
import { Spinner } from './Spinner';

/* ------------------------------------------------------------------ Skeleton */

export interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  variant?: 'rect' | 'text' | 'circle';
  className?: string;
}

/** Placeholder shown while real data loads. The shimmer only moves a pseudo-element with `transform`. */
export function Skeleton({ width, height, variant = 'rect', className }: SkeletonProps) {
  const style: CSSProperties = { inlineSize: width, blockSize: height };
  return (
    <span
      className={cx('cos-skeleton', `cos-skeleton--${variant}`, className)}
      style={style}
      aria-hidden="true"
    />
  );
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div className="cos-skeleton-text" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} variant="text" width={i === lines - 1 ? '62%' : '100%'} />
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- SuccessCheck */

export function SuccessCheck({ size = 72, label }: { size?: number; label?: string }) {
  const { t } = useTheme();
  return (
    <svg
      className="cos-check"
      width={size}
      height={size}
      viewBox="0 0 72 72"
      role="img"
      aria-label={label ?? t.success}
    >
      <circle
        className="cos-check__ring"
        cx="36"
        cy="36"
        r="31"
        fill="none"
        strokeWidth="5"
        pathLength="100"
      />
      <path
        className="cos-check__tick"
        d="M22 37.5 31.5 47 50.5 26"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="100"
      />
    </svg>
  );
}

/* ----------------------------------------------------------------- Modal */

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Do not close on scrim click or Escape (for destructive in-flight work). */
  dismissible?: boolean;
  headerAccent?: Intent;
}

function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  dismissible = true,
  headerAccent,
}: ModalProps) {
  const { t, dir } = useTheme();
  const { mounted, state } = usePresence(open, 220);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  useFocusTrap(panel, open);
  useScrollLock(mounted);

  useEffect(() => {
    if (!open || !dismissible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, dismissible, onClose]);

  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(
    <div className="cos-modal" data-state={state} dir={dir}>
      <div
        className="cos-modal__scrim"
        onClick={dismissible ? onClose : undefined}
        aria-hidden="true"
      />
      <div
        ref={panel}
        className={cx('cos-modal__panel', `cos-modal__panel--${size}`)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        data-intent={headerAccent}
        tabIndex={-1}
      >
        <header className="cos-modal__head">
          <div>
            <h2 id={titleId} className="cos-modal__title">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="cos-modal__desc">
                {description}
              </p>
            ) : null}
          </div>
          {dismissible ? (
            <IconButton intent="cancel" icon={<X size={20} />} label={t.close} onClick={onClose} />
          ) : null}
        </header>
        {children ? <div className="cos-modal__body">{children}</div> : null}
        {footer ? <footer className="cos-modal__foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  intent: Intent;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  icon?: ReactNode;
}

/** The confirm button takes the colour of the action (red for delete, green for save, ...). */
export function ConfirmDialog({
  open,
  intent,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  loading,
  icon,
}: ConfirmDialogProps) {
  const Fallback =
    intent === 'delete' || intent === 'reject'
      ? TriangleAlert
      : intent === 'warning'
        ? CircleAlert
        : CircleCheck;
  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      dismissible={!loading}
      headerAccent={intent}
      title={
        <span className="cos-confirm__title">
          <span className="cos-confirm__icon" data-intent={intent} aria-hidden="true">
            {icon ?? <Fallback size={22} />}
          </span>
          {title}
        </span>
      }
      footer={
        <>
          <Button intent="cancel" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button intent={intent} onClick={onConfirm} loading={loading} data-autofocus>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="cos-confirm__message">{message}</p>
    </Modal>
  );
}

/* ----------------------------------------------------------------- Toasts */

export type ToastTone = 'success' | 'error' | 'warning' | 'info';
export interface ToastInput {
  tone?: ToastTone;
  title: string;
  description?: string;
  /** Milliseconds; 0 keeps it until dismissed. Errors stay longer by default. */
  duration?: number;
}
interface ToastItem extends Required<Pick<ToastInput, 'tone' | 'title'>> {
  id: number;
  description?: string;
  duration: number;
}

const ToastContext = createContext<((t: ToastInput) => void) | null>(null);

const TONE_ICON = {
  success: CircleCheck,
  error: CircleAlert,
  warning: TriangleAlert,
  info: Info,
} as const;

function ToastView({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const { t } = useTheme();
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const Icon = TONE_ICON[item.tone];

  const dismiss = useCallback(() => {
    setLeaving(true);
    window.setTimeout(() => onDismiss(item.id), 220);
  }, [item.id, onDismiss]);

  const arm = useCallback(() => {
    if (item.duration > 0) timer.current = window.setTimeout(dismiss, item.duration);
  }, [item.duration, dismiss]);
  const disarm = () => window.clearTimeout(timer.current);

  useEffect(() => {
    arm();
    return disarm;
  }, [arm]);

  return (
    <div
      className="cos-toast"
      data-tone={item.tone}
      data-state={leaving ? 'closed' : 'open'}
      role={item.tone === 'error' ? 'alert' : 'status'}
      onPointerEnter={disarm}
      onPointerLeave={arm}
    >
      <Icon className="cos-toast__icon" size={22} aria-hidden="true" />
      <div className="cos-toast__text">
        <strong>{item.title}</strong>
        {item.description ? <span>{item.description}</span> : null}
      </div>
      <IconButton
        intent="cancel"
        size="sm"
        icon={<X size={16} />}
        label={t.dismiss}
        onClick={dismiss}
      />
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const seq = useRef(0);
  const { dir } = useTheme();
  // The portal exists only in the browser; waiting for mount keeps server and client markup identical.
  useEffect(() => setMounted(true), []);

  const push = useCallback((input: ToastInput) => {
    const tone = input.tone ?? 'info';
    seq.current += 1;
    const item: ToastItem = {
      id: seq.current,
      tone,
      title: input.title,
      description: input.description,
      duration: input.duration ?? (tone === 'error' ? 8000 : 5000),
    };
    setItems((prev) => [...prev.slice(-3), item]);
  }, []);
  const remove = useCallback(
    (id: number) => setItems((prev) => prev.filter((x) => x.id !== id)),
    [],
  );
  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {mounted
        ? createPortal(
            <div className="cos-toasts" dir={dir}>
              {items.map((item) => (
                <ToastView key={item.id} item={item} onDismiss={remove} />
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

export function useToast(): (t: ToastInput) => void {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

/* ------------------------------------------------------------ Notification */

export interface NotificationItemProps {
  title: string;
  body?: string;
  time: string;
  tone?: ToastTone;
  unread?: boolean;
}

/** One entry in the notification centre. New items slide in (respecting reduced motion). */
export function NotificationItem({
  title,
  body,
  time,
  tone = 'info',
  unread,
}: NotificationItemProps) {
  const Icon = TONE_ICON[tone];
  return (
    <li className="cos-notice" data-tone={tone} data-unread={unread || undefined}>
      <Icon className="cos-notice__icon" size={20} aria-hidden="true" />
      <div className="cos-notice__text">
        <strong>{title}</strong>
        {body ? <span>{body}</span> : null}
      </div>
      <time className="cos-notice__time">{time}</time>
    </li>
  );
}

/* -------------------------------------------------------------- PageLoader */

export function PageLoader({ label }: { label?: string }) {
  const { t } = useTheme();
  return (
    <div className="cos-pageloader" role="status" aria-live="polite">
      <Spinner size={36} label="" />
      <span>{label ?? t.loading}</span>
    </div>
  );
}
