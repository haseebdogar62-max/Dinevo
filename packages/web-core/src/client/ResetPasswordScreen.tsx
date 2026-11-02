'use client';

import { useState, type FormEvent } from 'react';
import { PartyPopper, ShieldCheck } from 'lucide-react';
import { GradientButton, PasswordField, useTheme } from '@cafeos/design-system';
import { AuthLayout } from './AuthLayout';
import { bff } from './bff';
import { useDescribeError } from './data';
import { PasswordRules, passwordIsAcceptable } from './PasswordRules';
import { useT } from '../i18n';
import type { LoginApp } from './LoginScreen';

const GRADIENT = { admin: 'brand', super: 'royal', customer: 'sunset' } as const;

/** Used for both "forgot password" links and first-time invitations: same API, different wording. */
export function ResetPasswordScreen({
  app,
  token,
  mode,
}: {
  app: LoginApp;
  token: string | undefined;
  mode: 'reset' | 'invite';
}) {
  const t = useT();
  const { Link } = useTheme();
  const describe = useDescribeError();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = again.length > 0 && again !== password;
  const ready = Boolean(token) && passwordIsAcceptable(password) && password === again;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !ready) return;
    setBusy(true);
    setError(null);
    try {
      await bff.reset(token, password);
      setDone(true);
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'invite' ? t('reset.inviteTitle') : t('reset.title');
  return (
    <AuthLayout
      gradient={GRADIENT[app]}
      headline={t(`login.brand.${app}Headline`)}
      points={[t('login.brand.point1'), t('login.brand.point2'), t('login.brand.point3')]}
      logoSuffix={app === 'super' ? 'Platform' : app === 'admin' ? 'Admin' : undefined}
    >
      {done ? (
        <div className="cos-stack cos-stack--lg cos-center">
          <span className="cos-auth__badge" aria-hidden="true">
            {mode === 'invite' ? <PartyPopper size={32} /> : <ShieldCheck size={32} />}
          </span>
          <header className="cos-auth__head">
            <h1>{t('reset.doneTitle')}</h1>
            <p>{t('reset.doneBody')}</p>
          </header>
          <GradientButton gradient={GRADIENT[app]} size="lg" fullWidth href="/login">
            {t('reset.goToLogin')}
          </GradientButton>
        </div>
      ) : (
        <form className="cos-stack cos-stack--lg" onSubmit={submit} noValidate>
          <header className="cos-auth__head">
            <h1>{title}</h1>
            <p>{mode === 'invite' ? t('reset.inviteBody') : ''}</p>
          </header>
          {!token ? (
            <p className="cos-auth__error" role="alert">
              {t('reset.missingToken')} <Link href="/forgot-password">{t('forgot.title')}</Link>
            </p>
          ) : null}
          <PasswordField
            label={t('reset.newPassword')}
            name="new-password"
            autoComplete="new-password"
            showLabel={t('common.showPassword')}
            hideLabel={t('common.hidePassword')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={!token}
            data-autofocus=""
            required
          />
          <PasswordRules password={password} />
          <PasswordField
            label={t('reset.confirmPassword')}
            name="confirm-password"
            autoComplete="new-password"
            showLabel={t('common.showPassword')}
            hideLabel={t('common.hidePassword')}
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            error={mismatch ? t('password.mismatch') : undefined}
            disabled={!token}
            required
          />
          {error ? (
            <p className="cos-auth__error" role="alert">
              {error}
            </p>
          ) : null}
          <GradientButton
            gradient={GRADIENT[app]}
            size="lg"
            type="submit"
            fullWidth
            loading={busy}
            disabled={!ready}
          >
            {mode === 'invite' ? t('reset.inviteSubmit') : t('reset.submit')}
          </GradientButton>
        </form>
      )}
    </AuthLayout>
  );
}
