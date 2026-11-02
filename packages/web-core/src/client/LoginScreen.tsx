'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Copy, Mail, Store } from 'lucide-react';
import { z } from 'zod';
import { palette, WHITE } from '@cafeos/design-tokens';
import {
  Button,
  GradientButton,
  OtpInput,
  PasswordField,
  Spinner,
  TextField,
  useTheme,
  useToast,
} from '@cafeos/design-system';
import { AuthLayout } from './AuthLayout';
import { bff, type SignedIn } from './bff';
import { useDescribeError } from './data';
import { useT } from '../i18n';

export type LoginApp = 'admin' | 'super' | 'customer';

type Step =
  | { name: 'credentials' }
  | { name: 'mfa'; backup: boolean }
  | { name: 'enroll' }
  | { name: 'backup'; codes: string[]; session: SignedIn }
  | { name: 'choose'; session: SignedIn };

const GRADIENT = { admin: 'brand', super: 'royal', customer: 'sunset' } as const;
const emailOk = (v: string) => z.email().safeParse(v.trim()).success;

function safeDestination(next: string | undefined, fallback: string): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/api/')
    ? next
    : fallback;
}

export interface LoginScreenProps {
  app: LoginApp;
  /** Where to go after signing in when the URL has no `next`. */
  home?: string;
  next?: string;
  forgotHref?: string;
  registerHref?: string;
}

export function LoginScreen({
  app,
  home = '/',
  next,
  forgotHref = '/forgot-password',
  registerHref,
}: LoginScreenProps) {
  const t = useT();
  const { Link, setLocale } = useTheme();
  const describe = useDescribeError();
  const toast = useToast();
  const [step, setStep] = useState<Step>({ name: 'credentials' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [backupCode, setBackupCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const destination = safeDestination(next, home);

  const arrive = useCallback(
    (s: SignedIn) => {
      if (s.user.locale === 'en' || s.user.locale === 'ur') setLocale(s.user.locale);
      if (app === 'admin' && s.memberships.length > 1 && s.activeTenantId === null) {
        setStep({ name: 'choose', session: s });
        return;
      }
      window.location.assign(destination);
    },
    [app, destination, setLocale],
  );

  const guarded = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  };

  const submitCredentials = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!emailOk(email) || password.length === 0) return;
    void guarded(async () => {
      const r = await bff.login({ email: email.trim(), password });
      if (r.status === 'AUTHENTICATED') arrive(r);
      else if (r.status === 'MFA_REQUIRED') setStep({ name: 'mfa', backup: false });
      else setStep({ name: 'enroll' });
    });
  };

  const submitMfa = (value?: string) => {
    if (step.name !== 'mfa') return;
    void guarded(async () => {
      const r = await bff.verifyMfa(
        step.backup ? { backupCode: backupCode.trim() } : { code: value ?? code },
      );
      arrive(r);
    });
  };

  const headline = t(`login.brand.${app}Headline`);
  const points = [
    t('login.brand.point1'),
    t('login.brand.point2'),
    t('login.brand.point3'),
  ] as const;

  return (
    <AuthLayout
      gradient={GRADIENT[app]}
      headline={headline}
      points={points}
      logoSuffix={app === 'super' ? 'Platform' : app === 'admin' ? 'Admin' : undefined}
    >
      {step.name === 'credentials' ? (
        <form className="cos-stack cos-stack--lg" onSubmit={submitCredentials} noValidate>
          <header className="cos-auth__head">
            <h1>{t(`login.${app}.title`)}</h1>
            <p>{t(`login.${app}.subtitle`)}</p>
          </header>
          <TextField
            label={t('login.emailLabel')}
            type="email"
            name="email"
            autoComplete="username"
            inputMode="email"
            icon={<Mail size={18} />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={touched && !emailOk(email) ? t('errors.validation_failed') : undefined}
            required
            data-autofocus=""
          />
          <PasswordField
            label={t('login.passwordLabel')}
            name="password"
            autoComplete="current-password"
            showLabel={t('common.showPassword')}
            hideLabel={t('common.hidePassword')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={touched && password.length === 0 ? t('errors.validation_failed') : undefined}
            required
          />
          {error ? (
            <p className="cos-auth__error" role="alert">
              {error}
            </p>
          ) : null}
          <GradientButton gradient={GRADIENT[app]} size="lg" type="submit" fullWidth loading={busy}>
            {busy ? t('login.signingIn') : t('login.submit')}
          </GradientButton>
          <div className="cos-auth__links">
            <Link href={forgotHref}>{t('login.forgot')}</Link>
            {registerHref ? (
              <span>
                {t('login.noAccount')} <Link href={registerHref}>{t('login.createAccount')}</Link>
              </span>
            ) : null}
          </div>
        </form>
      ) : null}

      {step.name === 'mfa' ? (
        <form
          className="cos-stack cos-stack--lg"
          onSubmit={(e) => {
            e.preventDefault();
            submitMfa();
          }}
        >
          <header className="cos-auth__head">
            <h1>{t('login.mfaTitle')}</h1>
            <p>{t('login.mfaBody')}</p>
          </header>
          {step.backup ? (
            <TextField
              label={t('login.backupLabel')}
              hint={t('login.backupHint')}
              value={backupCode}
              onChange={(e) => setBackupCode(e.target.value)}
              autoComplete="one-time-code"
              spellCheck={false}
              data-autofocus=""
              required
            />
          ) : (
            <OtpInput
              label={t('login.codeLabel')}
              value={code}
              onChange={setCode}
              onComplete={(v) => submitMfa(v)}
              // Focus moves here only after the person submitted their password (a step they caused), never on page load.
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              disabled={busy}
            />
          )}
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
            disabled={step.backup ? backupCode.trim().length < 8 : code.length !== 6}
          >
            {t('login.verify')}
          </GradientButton>
          <div className="cos-auth__links">
            <button
              type="button"
              className="cos-linkbtn"
              onClick={() => {
                setError(null);
                setStep({ name: 'mfa', backup: !step.backup });
              }}
            >
              {step.backup ? t('login.useApp') : t('login.useBackup')}
            </button>
            <button
              type="button"
              className="cos-linkbtn"
              onClick={() => {
                setError(null);
                setStep({ name: 'credentials' });
              }}
            >
              <ArrowLeft size={16} className="cos-flip" aria-hidden="true" /> {t('common.back')}
            </button>
          </div>
        </form>
      ) : null}

      {step.name === 'enroll' ? (
        <Enroll
          gradient={GRADIENT[app]}
          onDone={(session, codes) => setStep({ name: 'backup', codes, session })}
          onBack={() => setStep({ name: 'credentials' })}
        />
      ) : null}

      {step.name === 'backup' ? (
        <div className="cos-stack cos-stack--lg">
          <header className="cos-auth__head">
            <h1>{t('login.backupTitle')}</h1>
            <p>{t('login.backupBody')}</p>
          </header>
          <ul className="cos-codes" aria-label={t('login.backupTitle')}>
            {step.codes.map((c) => (
              <li key={c}>
                <code>{c}</code>
              </li>
            ))}
          </ul>
          <Button
            intent="export"
            icon={<Copy size={18} />}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(step.codes.join('\n'));
                toast({ tone: 'success', title: t('common.copied') });
              } catch {
                toast({ tone: 'error', title: t('errors.generic') });
              }
            }}
          >
            {t('login.copyAll')}
          </Button>
          <GradientButton
            gradient={GRADIENT[app]}
            size="lg"
            fullWidth
            onClick={() => arrive(step.session)}
          >
            {t('login.savedThem')}
          </GradientButton>
        </div>
      ) : null}

      {step.name === 'choose' ? (
        <div className="cos-stack cos-stack--lg">
          <header className="cos-auth__head">
            <h1>{t('login.chooseRestaurant')}</h1>
            <p>{t('login.chooseRestaurantBody')}</p>
          </header>
          {error ? (
            <p className="cos-auth__error" role="alert">
              {error}
            </p>
          ) : null}
          <ul className="cos-choose">
            {step.session.memberships.map((m) => (
              <li key={m.tenantId}>
                <span className="cos-choose__icon" aria-hidden="true">
                  <Store size={20} />
                </span>
                <span className="cos-choose__name">{m.tenantName}</span>
                <Button
                  intent="dashboard"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void guarded(async () => {
                      await bff.switchTenant(m.tenantId);
                      window.location.assign(destination);
                    })
                  }
                >
                  {t('login.openRestaurant')}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </AuthLayout>
  );
}

function Enroll({
  gradient,
  onDone,
  onBack,
}: {
  gradient: 'brand' | 'royal' | 'sunset';
  onDone: (s: SignedIn, codes: string[]) => void;
  onBack: () => void;
}) {
  const t = useT();
  const describe = useDescribeError();
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const s = await bff.enroll();
        if (!live) return;
        setSetup(s);
        const { default: QRCode } = await import('qrcode');
        const url = await QRCode.toDataURL(s.otpauthUrl, {
          margin: 1,
          width: 216,
          color: { dark: palette.dark, light: WHITE },
        });
        if (live) setQr(url);
      } catch (e) {
        if (live) setError(describe(e));
      }
    })();
    return () => {
      live = false;
    };
  }, [describe]);

  const activate = async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await bff.activate(value);
      if ('status' in r && r.backupCodes) onDone(r, r.backupCodes);
      else setError(t('errors.generic'));
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="cos-stack cos-stack--lg"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 6) void activate(code);
      }}
    >
      <header className="cos-auth__head">
        <h1>{t('login.enrollTitle')}</h1>
        <p>{t('login.enrollBody')}</p>
      </header>
      <ol className="cos-steps">
        <li>{t('login.enrollStep1')}</li>
        <li>{t('login.enrollStep2')}</li>
        <li>{t('login.enrollStep3')}</li>
      </ol>
      <div className="cos-qr">
        {qr ? (
          <img src={qr} width={216} height={216} alt={t('login.scanAlt')} />
        ) : (
          <Spinner size={32} />
        )}
      </div>
      {setup ? (
        <p className="cos-qr__key">
          <span>{t('login.manualKey')}</span>
          <code dir="ltr">{setup.secret}</code>
        </p>
      ) : null}
      <OtpInput
        label={t('login.codeLabel')}
        value={code}
        onChange={setCode}
        disabled={busy || !setup}
      />
      {error ? (
        <p className="cos-auth__error" role="alert">
          {error}
        </p>
      ) : null}
      <GradientButton
        gradient={gradient}
        size="lg"
        type="submit"
        fullWidth
        loading={busy}
        disabled={code.length !== 6 || !setup}
      >
        {t('login.activate')}
      </GradientButton>
      <div className="cos-auth__links">
        <button type="button" className="cos-linkbtn" onClick={onBack}>
          <ArrowLeft size={16} className="cos-flip" aria-hidden="true" /> {t('common.back')}
        </button>
      </div>
    </form>
  );
}
