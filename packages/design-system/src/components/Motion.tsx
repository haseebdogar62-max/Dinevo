'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { cx } from '../lib/cx';
import { useTheme } from '../theme/ThemeProvider';
import { Button, IconButton } from './Button';
import { CafeOSMark } from './EmptyState';

/** Content fades and slides in (220 ms). Reduced motion: opacity only, shorter. */
export function FadeIn({
  children,
  delay = 0,
  as: Tag = 'div',
  className,
}: {
  children: ReactNode;
  delay?: number;
  as?: 'div' | 'section' | 'li';
  className?: string;
}) {
  const style = { ['--cos-delay' as string]: `${delay}ms` } as CSSProperties;
  return (
    <Tag className={cx('cos-fadein', className)} style={style}>
      {children}
    </Tag>
  );
}

/** Route change: the new page fades and rises in. Pass the pathname as `transitionKey`. */
export function PageTransition({
  transitionKey,
  children,
}: {
  transitionKey: string;
  children: ReactNode;
}) {
  return (
    <div key={transitionKey} className="cos-page">
      {children}
    </div>
  );
}

/** Splash: logo scales in, ring pulses, wordmark rises. 1.5 s; reduced motion shows it static. */
export function SplashScreen({ title = 'CafeOS', tagline }: { title?: string; tagline?: string }) {
  return (
    <div className="cos-splash" role="status" aria-live="polite" data-gradient="brand">
      <span className="cos-splash__ring" aria-hidden="true" />
      <span className="cos-splash__logo">
        <CafeOSMark size={88} />
      </span>
      <span className="cos-splash__title">{title}</span>
      {tagline ? <span className="cos-splash__tagline">{tagline}</span> : null}
    </div>
  );
}

export interface AddToCartButtonProps {
  label: string;
  addedLabel: string;
  onAdd: () => void;
  disabled?: boolean;
}

/** Add-to-cart feedback: the icon pops and the label confirms for 1.4 s. */
export function AddToCartButton({ label, addedLabel, onAdd, disabled }: AddToCartButtonProps) {
  const [added, setAdded] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <Button
      intent={added ? 'confirm' : 'add'}
      className="cos-addcart"
      data-added={added || undefined}
      disabled={disabled}
      icon={added ? <Check size={18} className="cos-pop" /> : <ShoppingCart size={18} />}
      onClick={() => {
        onAdd();
        setAdded(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setAdded(false), 1400);
      }}
    >
      <span aria-live="polite">{added ? addedLabel : label}</span>
    </Button>
  );
}

export interface CartLineProps {
  name: string;
  /** Already formatted by the caller (currency formatting belongs to the app). */
  price: string;
  quantity: number;
  onQuantityChange: (q: number) => void;
  onRemove: () => void;
  removeLabel: string;
  decreaseLabel: string;
  increaseLabel: string;
}

/** A cart row that enters with a slide and leaves with a collapse. */
export function CartLine({
  name,
  price,
  quantity,
  onQuantityChange,
  onRemove,
  removeLabel,
  decreaseLabel,
  increaseLabel,
}: CartLineProps) {
  const { t } = useTheme();
  const [leaving, setLeaving] = useState(false);
  return (
    <li className="cos-cartline" data-state={leaving ? 'closed' : 'open'}>
      <div className="cos-cartline__info">
        <strong>{name}</strong>
        <span>{price}</span>
      </div>
      <div className="cos-cartline__qty" role="group" aria-label={t.quantity}>
        <IconButton
          intent="cancel"
          size="sm"
          icon={<Minus size={16} />}
          label={decreaseLabel}
          disabled={quantity <= 1}
          onClick={() => onQuantityChange(quantity - 1)}
        />
        <output aria-live="polite">{quantity}</output>
        <IconButton
          intent="add"
          size="sm"
          variant="solid"
          icon={<Plus size={16} />}
          label={increaseLabel}
          onClick={() => onQuantityChange(quantity + 1)}
        />
      </div>
      <IconButton
        intent="delete"
        size="sm"
        icon={<Trash2 size={16} />}
        label={removeLabel}
        onClick={() => {
          setLeaving(true);
          window.setTimeout(onRemove, 220);
        }}
      />
    </li>
  );
}
