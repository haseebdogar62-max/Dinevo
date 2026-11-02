'use client';

import { Check, Circle } from 'lucide-react';
import { evaluatePasswordPolicy } from '@cafeos/business-rules';
import { useT } from '../i18n';

/** Live checklist driven by the same password rules the API enforces. */
export function PasswordRules({
  password,
  email,
  name,
}: {
  password: string;
  email?: string;
  name?: string;
}) {
  const t = useT();
  const { problems } = evaluatePasswordPolicy(password, { email, displayName: name });
  const has = (p: string) => problems.includes(p as never);
  const touched = password.length > 0;
  const items = [
    { label: t('password.minLength'), ok: !has('too_short') && !has('too_long') },
    { label: t('password.notCommon'), ok: !has('too_common') },
    { label: t('password.notNumbersOnly'), ok: !has('digits_only') && !has('repeated_character') },
    { label: t('password.notYou'), ok: !has('contains_email') && !has('contains_name') },
  ];
  return (
    <div className="cos-rules" aria-live="polite">
      <p className="cos-rules__title">{t('password.rulesTitle')}</p>
      <ul>
        {items.map((i) => (
          <li key={i.label} data-ok={touched && i.ok ? 'true' : undefined}>
            {touched && i.ok ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Circle size={16} aria-hidden="true" />
            )}
            <span>{i.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function passwordIsAcceptable(
  password: string,
  ctx: { email?: string; name?: string } = {},
): boolean {
  return evaluatePasswordPolicy(password, { email: ctx.email, displayName: ctx.name }).ok;
}
