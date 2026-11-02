'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, MailCheck, Mail } from 'lucide-react';
import { z } from 'zod';
import { GradientButton, TextField, useTheme } from '@cafeos/design-system';
import { AuthLayout } from './AuthLayout';
import { bff } from './bff';
import { useDescribeError } from './data';
import { useT } from '../i18n';
import type { LoginApp } from './LoginScreen';

const GRADIENT = { admin: 'brand', super: 'royal', customer: 'sunset' } as const;

export function ForgotPasswordScreen({ app }: { app: LoginApp }) {
  const t = useT();
  const { Link } = useTheme();
  const describe = useDescribeError();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!z.email().safeParse(email.trim()).success) {
      setError(t('errors.validation_failed'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await bff.forgot(email.trim());
      setSent(true);
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      gradient={GRADIENT[app]}
      headline={t(`login.brand.${app}Headline`)}
      points={[t('login.brand.point1'), t('login.brand.point2'), t('login.brand.point3')]}
      logoSuffix={app === 'super' ? 'Platform' : app === 'admin' ? 'Admin' : undefined}
    >
      {sent ? (
        <div className="cos-stack cos-stack--lg cos-center">
          <span className="cos-auth__badge" aria-hidden="true">
            <MailCheck size={32} />
          </span>
          <header className="cos-auth__head">
            <h1>{t('forgot.sentTitle')}</h1>
            <p>{t('forgot.sentBody')}</p>
          </header>
          <Link href="/login" className="cos-auth__backlink">
            <ArrowLeft size={16} className="cos-flip" aria-hidden="true" />{' '}
            {t('forgot.backToLogin')}
          </Link>
        </div>
      ) : (
        <form className="cos-stack cos-stack--lg" onSubmit={submit} noValidate>
          <header className="cos-auth__head">
            <h1>{t('forgot.title')}</h1>
            <p>{t('forgot.body')}</p>
          </header>
          <TextField
            label={t('login.emailLabel')}
            type="email"
            autoComplete="email"
            inputMode="email"
            icon={<Mail size={18} />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            data-autofocus=""
          />
          {error ? (
            <p className="cos-auth__error" role="alert">
              {error}
            </p>
          ) : null}
          <GradientButton gradient={GRADIENT[app]} size="lg" type="submit" fullWidth loading={busy}>
            {t('forgot.send')}
          </GradientButton>
          <Link href="/login" className="cos-auth__backlink">
            <ArrowLeft size={16} className="cos-flip" aria-hidden="true" />{' '}
            {t('forgot.backToLogin')}
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}
