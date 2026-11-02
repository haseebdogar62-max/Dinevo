'use client';

import { useState, type FormEvent } from 'react';
import { Mail, PartyPopper, UserRound } from 'lucide-react';
import { z } from 'zod';
import { GradientButton, PasswordField, TextField, useTheme } from '@cafeos/design-system';
import {
  AuthLayout,
  PasswordRules,
  bff,
  passwordIsAcceptable,
  useDescribeError,
  useT,
} from '@cafeos/web-core/client';
import { useAppT } from '@/messages';

export function RegisterScreen() {
  const t = useT();
  const at = useAppT();
  const { Link, locale } = useTheme();
  const describe = useDescribeError();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailOk = z.email().safeParse(email.trim()).success;
  const pwOk = passwordIsAcceptable(password, { email, name });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !emailOk || !pwOk) return;
    setBusy(true);
    setError(null);
    try {
      await bff.register({ email: email.trim(), password, displayName: name.trim(), locale });
      setDone(true);
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      gradient="sunset"
      headline={at('register.brandHeadline')}
      points={[t('login.brand.point1'), t('login.brand.point2'), t('login.brand.point3')]}
    >
      {done ? (
        <div className="cos-stack cos-stack--lg cos-center">
          <span className="cos-auth__badge" aria-hidden="true">
            <PartyPopper size={32} />
          </span>
          <header className="cos-auth__head">
            <h1>{at('register.doneTitle')}</h1>
            <p>{at('register.doneBody')}</p>
          </header>
          <GradientButton gradient="sunset" size="lg" fullWidth href="/login">
            {t('login.submit')}
          </GradientButton>
        </div>
      ) : (
        <form className="cos-stack cos-stack--lg" onSubmit={submit} noValidate>
          <header className="cos-auth__head">
            <h1>{at('register.title')}</h1>
            <p>{at('register.subtitle')}</p>
          </header>
          <TextField
            label={at('register.name')}
            icon={<UserRound size={18} />}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            required
            data-autofocus=""
            error={touched && !name.trim() ? at('register.nameRequired') : undefined}
          />
          <TextField
            label={at('register.email')}
            type="email"
            inputMode="email"
            autoComplete="email"
            icon={<Mail size={18} />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            error={touched && !emailOk ? at('register.emailInvalid') : undefined}
          />
          <PasswordField
            label={at('register.password')}
            name="new-password"
            autoComplete="new-password"
            showLabel={t('common.showPassword')}
            hideLabel={t('common.hidePassword')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <PasswordRules password={password} email={email} name={name} />
          {error ? (
            <p className="cos-auth__error" role="alert">
              {error}
            </p>
          ) : null}
          <GradientButton
            gradient="sunset"
            size="lg"
            type="submit"
            fullWidth
            loading={busy}
            disabled={!pwOk}
          >
            {at('register.submit')}
          </GradientButton>
          <div className="cos-auth__links">
            <span>
              {at('register.haveAccount')} <Link href="/login">{t('login.submit')}</Link>
            </span>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
