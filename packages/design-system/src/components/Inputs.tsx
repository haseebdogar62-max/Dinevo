'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { Check, ChevronDown, Eye, EyeOff, Search, X } from 'lucide-react';
import { cx } from '../lib/cx';
import { usePresence } from '../hooks/usePresence';
import { useTheme } from '../theme/ThemeProvider';
import { Button, IconButton } from './Button';

/* ------------------------------------------------------------- FieldShell */

interface FieldShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  optionalText?: string;
  children: ReactNode;
  className?: string;
}

function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  optionalText,
  children,
  className,
}: FieldShellProps) {
  return (
    <div className={cx('cos-field', className)} data-invalid={error ? 'true' : undefined}>
      <label className="cos-field__label" htmlFor={id}>
        {label}
        {required ? (
          <span className="cos-field__req" aria-hidden="true">
            {' '}
            *
          </span>
        ) : optionalText ? (
          <span className="cos-field__opt"> ({optionalText})</span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p className="cos-field__error" id={`${id}-err`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="cos-field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const describedBy = (id: string, hint?: string, error?: string) =>
  error ? `${id}-err` : hint ? `${id}-hint` : undefined;

/* -------------------------------------------------------------- TextField */

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'size' | 'prefix'
> {
  label: string;
  hint?: string;
  error?: string;
  icon?: ReactNode;
  endAdornment?: ReactNode;
  showOptional?: boolean;
  wrapperClassName?: string;
}

export function TextField({
  label,
  hint,
  error,
  icon,
  endAdornment,
  showOptional,
  wrapperClassName,
  className,
  id,
  required,
  ...rest
}: TextFieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  const { t } = useTheme();
  return (
    <FieldShell
      id={fid}
      label={label}
      hint={hint}
      error={error}
      required={required}
      optionalText={showOptional && !required ? t.optional : undefined}
      className={wrapperClassName}
    >
      <div className="cos-input" data-has-icon={icon ? 'true' : undefined}>
        {icon ? (
          <span className="cos-input__icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <input
          id={fid}
          className={cx('cos-input__control', className)}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, hint, error)}
          {...rest}
        />
        {endAdornment ? <span className="cos-input__end">{endAdornment}</span> : null}
      </div>
    </FieldShell>
  );
}

export interface PasswordFieldProps extends Omit<TextFieldProps, 'type' | 'endAdornment'> {
  showLabel: string;
  hideLabel: string;
}

export function PasswordField({ showLabel, hideLabel, ...rest }: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      {...rest}
      type={shown ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      endAdornment={
        <IconButton
          intent="dashboard"
          size="sm"
          icon={shown ? <EyeOff size={18} /> : <Eye size={18} />}
          label={shown ? hideLabel : showLabel}
          onClick={() => setShown((s) => !s)}
        />
      }
    />
  );
}

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function TextArea({ label, hint, error, className, id, required, ...rest }: TextAreaProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell id={fid} label={label} hint={hint} error={error} required={required}>
      <div className="cos-input">
        <textarea
          id={fid}
          className={cx('cos-input__control cos-input__control--area', className)}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, hint, error)}
          {...rest}
        />
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------------------ SearchField */

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Accessible name; also the placeholder. */
  label: string;
  /** When given, an action-coloured (cyan) search button is shown and Enter submits. */
  onSubmit?: (value: string) => void;
  submitLabel?: string;
  loading?: boolean;
  className?: string;
}

export function SearchField({
  value,
  onChange,
  label,
  onSubmit,
  submitLabel,
  loading,
  className,
}: SearchFieldProps) {
  const { t } = useTheme();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <form
      role="search"
      className={cx('cos-search', className)}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.(value);
      }}
    >
      <div className="cos-input" data-has-icon="true">
        <span className="cos-input__icon" aria-hidden="true">
          <Search size={18} />
        </span>
        <input
          ref={ref}
          type="search"
          className="cos-input__control"
          aria-label={label}
          placeholder={label}
          value={value}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          autoComplete="off"
          enterKeyHint="search"
        />
        {value ? (
          <span className="cos-input__end">
            <IconButton
              intent="cancel"
              size="sm"
              icon={<X size={16} />}
              label={t.clear}
              onClick={() => {
                onChange('');
                ref.current?.focus();
              }}
            />
          </span>
        ) : null}
      </div>
      {onSubmit ? (
        <Button intent="search" type="submit" icon={<Search size={18} />} loading={loading}>
          {submitLabel ?? t.search}
        </Button>
      ) : null}
    </form>
  );
}

/* ----------------------------------------------------------------- Select */

export interface SelectOption {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}
export interface SelectProps {
  label: string;
  options: readonly SelectOption[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
}

/** ARIA 1.2 select-only combobox with an animated listbox. Full keyboard support and type-ahead. */
export function Select({
  label,
  options,
  value,
  onChange,
  placeholder,
  hint,
  error,
  required,
  disabled,
  className,
  id,
}: SelectProps) {
  const auto = useId();
  const sid = id ?? auto;
  const listId = `${sid}-list`;
  const { t } = useTheme();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { mounted, state } = usePresence(open, 150);
  const root = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const selected = options.find((o) => o.value === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const openList = () => {
    if (disabled) return;
    const i = Math.max(
      0,
      options.findIndex((o) => o.value === value),
    );
    setActive(i);
    setOpen(true);
  };
  const commit = (i: number) => {
    const o = options[i];
    if (o && !o.disabled) {
      onChange(o.value);
      setOpen(false);
    }
  };
  const move = (delta: number) => {
    let i = active;
    for (let n = 0; n < options.length; n += 1) {
      i = (i + delta + options.length) % options.length;
      if (!options[i]?.disabled) break;
    }
    setActive(i);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) openList();
        else move(1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) openList();
        else move(-1);
        break;
      case 'Home':
        if (open) {
          e.preventDefault();
          setActive(0);
        }
        break;
      case 'End':
        if (open) {
          e.preventDefault();
          setActive(options.length - 1);
        }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (open) commit(active);
        else openList();
        break;
      case 'Escape':
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        }
        break;
      case 'Tab':
        if (open) commit(active);
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          const now = Date.now();
          typed.current.text = now - typed.current.at > 600 ? e.key : typed.current.text + e.key;
          typed.current.at = now;
          const q = typed.current.text.toLowerCase();
          const i = options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(q));
          if (i >= 0) {
            if (!open) setOpen(true);
            setActive(i);
          }
        }
    }
  };

  return (
    <FieldShell
      id={sid}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      <div className="cos-select" ref={root}>
        <button
          id={sid}
          type="button"
          role="combobox"
          className="cos-select__button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open ? `${sid}-opt-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(sid, hint, error)}
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKeyDown}
          data-placeholder={selected ? undefined : 'true'}
        >
          <span className="cos-select__value">
            {selected?.icon ? <span aria-hidden="true">{selected.icon}</span> : null}
            {selected ? selected.label : (placeholder ?? t.selectOption)}
          </span>
          <ChevronDown className="cos-select__chevron" size={18} aria-hidden="true" />
        </button>
        {mounted ? (
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className="cos-select__list"
            data-state={state}
            tabIndex={-1}
          >
            {options.map((o, i) => (
              // Keyboard operation lives on the combobox (aria-activedescendant pattern), not on each option.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={o.value}
                id={`${sid}-opt-${i}`}
                role="option"
                aria-selected={o.value === value}
                aria-disabled={o.disabled || undefined}
                data-active={i === active ? 'true' : undefined}
                className="cos-select__option"
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => commit(i)}
              >
                {o.icon ? <span aria-hidden="true">{o.icon}</span> : null}
                <span className="cos-select__optlabel">{o.label}</span>
                {o.value === value ? <Check size={16} aria-hidden="true" /> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </FieldShell>
  );
}

/* ------------------------------------------------------------- OtpInput */

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
  label: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

export function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  label,
  error,
  disabled,
  autoFocus,
}: OtpInputProps) {
  const { t } = useTheme();
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const groupId = useId();
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  const set = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
  };
  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const onInput = (i: number, e: ChangeEvent<HTMLInputElement>) => {
    const chars = e.target.value.replace(/\D/g, '');
    if (!chars) return;
    const merged = (value.slice(0, i) + chars + value.slice(i + chars.length)).slice(0, length);
    set(merged);
    focus(Math.min(i + chars.length, length - 1));
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (digits[i]) set(value.slice(0, i) + value.slice(i + 1));
      else {
        set(value.slice(0, Math.max(0, i - 1)) + value.slice(i));
        focus(i - 1);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focus(i + 1);
    }
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text');
    set(text);
    focus(Math.min(text.replace(/\D/g, '').length, length - 1));
  };

  return (
    <div
      className="cos-otp"
      role="group"
      aria-labelledby={`${groupId}-l`}
      data-invalid={error ? 'true' : undefined}
    >
      <span className="cos-field__label" id={`${groupId}-l`}>
        {label}
      </span>
      <div className="cos-otp__row" dir="ltr">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="cos-otp__cell"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            value={d}
            disabled={disabled}
            // The caller opts in (the MFA step, where the code field is the only task on screen).
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={autoFocus && i === 0}
            aria-label={`${t.digit} ${i + 1} ${t.of} ${length}`}
            aria-invalid={error ? true : undefined}
            onChange={(e) => onInput(i, e)}
            onKeyDown={(e) => onKey(i, e)}
            onPaste={onPaste}
            onFocus={(e) => e.currentTarget.select()}
          />
        ))}
      </div>
      {error ? (
        <p className="cos-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------- DateField */

export interface DateFieldProps extends Omit<TextFieldProps, 'type' | 'icon' | 'endAdornment'> {
  /** ISO date (yyyy-mm-dd). */
  value?: string;
}

/** Uses the platform date picker (best accessibility and touch UX), wrapped in the same field styling. */
export function DateField(props: DateFieldProps) {
  return <TextField {...props} type="date" />;
}

/* ------------------------------------------------------------- Switch */

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
}

export function Switch({ checked, onChange, label, description, disabled, id }: SwitchProps) {
  const auto = useId();
  const sid = id ?? auto;
  return (
    <div className="cos-switchrow">
      <div className="cos-switchrow__text">
        <label htmlFor={sid} className="cos-switchrow__label">
          {label}
        </label>
        {description ? (
          <span className="cos-switchrow__desc" id={`${sid}-d`}>
            {description}
          </span>
        ) : null}
      </div>
      <button
        id={sid}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${sid}-d` : undefined}
        disabled={disabled}
        className="cos-switch"
        onClick={() => onChange(!checked)}
      >
        <span className="cos-switch__thumb" />
      </button>
    </div>
  );
}

/* ----------------------------------------------------------- Checkbox */

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'onChange'
> {
  label: ReactNode;
  onChange: (checked: boolean) => void;
  description?: string;
}

export function Checkbox({ label, description, onChange, className, id, ...rest }: CheckboxProps) {
  const auto = useId();
  const cid = id ?? auto;
  return (
    <div className={cx('cos-checkbox', className)}>
      <input
        id={cid}
        type="checkbox"
        className="cos-checkbox__input"
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={description ? `${cid}-d` : undefined}
        {...rest}
      />
      <span className="cos-checkbox__box" aria-hidden="true">
        <Check size={14} strokeWidth={3.5} />
      </span>
      <label htmlFor={cid} className="cos-checkbox__label">
        {label}
        {description ? (
          <span className="cos-checkbox__desc" id={`${cid}-d`}>
            {description}
          </span>
        ) : null}
      </label>
    </div>
  );
}

/* ------------------------------------------------------- FilterChips */

export interface FilterChipsProps {
  options: ReadonlyArray<{ value: string; label: string; icon?: ReactNode }>;
  value: readonly string[];
  onChange: (value: string[]) => void;
  ariaLabel: string;
  multiple?: boolean;
}

export function FilterChips({
  options,
  value,
  onChange,
  ariaLabel,
  multiple = true,
}: FilterChipsProps) {
  const toggle = (v: string) => {
    if (multiple) onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
    else onChange(value.includes(v) ? [] : [v]);
  };
  return (
    <div className="cos-chips" role="group" aria-label={ariaLabel}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            className="cos-filterchip"
            aria-pressed={on}
            onClick={() => toggle(o.value)}
          >
            {on ? (
              <Check size={14} aria-hidden="true" />
            ) : o.icon ? (
              <span aria-hidden="true">{o.icon}</span>
            ) : null}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
