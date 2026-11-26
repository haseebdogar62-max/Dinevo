import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import type { z } from 'zod';
import { Button, Field, Input, Spinner, toast, useMessages, usePreferences } from '@dinevo/ui';
import { useBackend } from '../../lib/backend';
import { useErrorText } from '../../lib/errors';
import { useValidationText } from '../../lib/validation';
import { AuthLayout, FormAlert } from './AuthLayout';
import { useAuth } from './AuthProvider';
import { authMessages } from './messages';
import { forgotSchema, resetSchema, signInSchema, signUpSchema } from './schemas';

const linkClass = 'font-semibold text-brand-violet hover:underline dark:text-brand-purple';

function SubmitButton({ busy, children }: { busy: boolean; children: string }) {
  return (
    <Button type="submit" variant="brand" className="w-full" disabled={busy}>
      {busy ? <Spinner /> : null}
      {children}
    </Button>
  );
}

export function SignInPage() {
  const t = useMessages(authMessages);
  const v = useValidationText();
  const errorText = useErrorText();
  const supabase = useBackend();
  const { session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  if (session) return <Navigate to={from} replace />;

  const onSubmit = async (values: z.infer<typeof signInSchema>) => {
    setError(null);
    const { error: authError } = await supabase.auth.signInWithPassword(values);
    if (authError) {
      setError(errorText(authError));
      return;
    }
    void navigate(from, { replace: true });
  };

  return (
    <AuthLayout title={t.signInTitle} subtitle={t.signInSubtitle}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => void form.handleSubmit(onSubmit)(e)}
      >
        {error ? <FormAlert>{error}</FormAlert> : null}
        <Field label={t.email} error={v(errors.email?.message)}>
          {(p) => (
            <Input {...p} type="email" autoComplete="email" dir="ltr" {...form.register('email')} />
          )}
        </Field>
        <Field label={t.password} error={v(errors.password?.message)}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="current-password"
              dir="ltr"
              {...form.register('password')}
            />
          )}
        </Field>
        <Link to="/forgot-password" className={`-mt-1 self-end text-sm ${linkClass}`}>
          {t.forgot}
        </Link>
        <SubmitButton busy={isSubmitting}>{t.signIn}</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        {t.noAccount}{' '}
        <Link to="/signup" className={linkClass}>
          {t.signUp}
        </Link>
      </p>
    </AuthLayout>
  );
}

export function SignUpPage() {
  const t = useMessages(authMessages);
  const v = useValidationText();
  const errorText = useErrorText();
  const supabase = useBackend();
  const locale = usePreferences((s) => s.locale);
  const { session } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  });
  const { errors, isSubmitting } = form.formState;

  if (session) return <Navigate to="/" replace />;

  if (sentTo) {
    return (
      <AuthLayout title={t.checkEmailTitle}>
        <FormAlert tone="success">{t.checkEmailText.replace('{email}', sentTo)}</FormAlert>
        <Button asChild variant="ghost" className="mt-4 w-full">
          <Link to="/login">{t.backToSignIn}</Link>
        </Button>
      </AuthLayout>
    );
  }

  const onSubmit = async (values: z.infer<typeof signUpSchema>) => {
    setError(null);
    const { data, error: authError } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.fullName, locale },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (authError) {
      setError(errorText(authError));
      return;
    }
    // When email confirmation is on, Supabase returns no session until the link is opened.
    if (!data.session) setSentTo(values.email);
  };

  return (
    <AuthLayout title={t.signUpTitle} subtitle={t.signUpSubtitle}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => void form.handleSubmit(onSubmit)(e)}
      >
        {error ? <FormAlert>{error}</FormAlert> : null}
        <Field label={t.fullName} error={v(errors.fullName?.message)}>
          {(p) => <Input {...p} autoComplete="name" {...form.register('fullName')} />}
        </Field>
        <Field label={t.email} error={v(errors.email?.message)}>
          {(p) => (
            <Input {...p} type="email" autoComplete="email" dir="ltr" {...form.register('email')} />
          )}
        </Field>
        <Field label={t.password} error={v(errors.password?.message)} hint={t.passwordHint}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              dir="ltr"
              {...form.register('password')}
            />
          )}
        </Field>
        <Field label={t.confirmPassword} error={v(errors.confirmPassword?.message)}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="new-password"
              dir="ltr"
              {...form.register('confirmPassword')}
            />
          )}
        </Field>
        <SubmitButton busy={isSubmitting}>{t.signUp}</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        {t.haveAccount}{' '}
        <Link to="/login" className={linkClass}>
          {t.signIn}
        </Link>
      </p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const t = useMessages(authMessages);
  const v = useValidationText();
  const errorText = useErrorText();
  const supabase = useBackend();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const form = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = async ({ email }: z.infer<typeof forgotSchema>) => {
    setError(null);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (authError) setError(errorText(authError));
    else setSent(true);
  };

  return (
    <AuthLayout title={t.forgotTitle} subtitle={t.forgotSubtitle}>
      {sent ? (
        <FormAlert tone="success">{t.linkSent}</FormAlert>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => void form.handleSubmit(onSubmit)(e)}
        >
          {error ? <FormAlert>{error}</FormAlert> : null}
          <Field label={t.email} error={v(errors.email?.message)}>
            {(p) => (
              <Input
                {...p}
                type="email"
                autoComplete="email"
                dir="ltr"
                {...form.register('email')}
              />
            )}
          </Field>
          <SubmitButton busy={isSubmitting}>{t.sendLink}</SubmitButton>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className={linkClass}>
          {t.backToSignIn}
        </Link>
      </p>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const t = useMessages(authMessages);
  const v = useValidationText();
  const errorText = useErrorText();
  const supabase = useBackend();
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = async ({ password }: z.infer<typeof resetSchema>) => {
    setError(null);
    const { error: authError } = await supabase.auth.updateUser({ password });
    if (authError) {
      setError(errorText(authError));
      return;
    }
    toast.success(t.passwordSaved);
    void navigate('/', { replace: true });
  };

  return (
    <AuthLayout title={t.resetTitle} subtitle={t.resetSubtitle}>
      {loading ? (
        <p className="text-sm text-ink-muted">{t.loading}</p>
      ) : !session ? (
        <>
          <FormAlert>{t.resetExpired}</FormAlert>
          <Button asChild variant="ghost" className="mt-4 w-full">
            <Link to="/forgot-password">{t.forgotTitle}</Link>
          </Button>
        </>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => void form.handleSubmit(onSubmit)(e)}
        >
          {error ? <FormAlert>{error}</FormAlert> : null}
          <Field label={t.newPassword} error={v(errors.password?.message)} hint={t.passwordHint}>
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                dir="ltr"
                {...form.register('password')}
              />
            )}
          </Field>
          <Field label={t.confirmPassword} error={v(errors.confirmPassword?.message)}>
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                dir="ltr"
                {...form.register('confirmPassword')}
              />
            )}
          </Field>
          <SubmitButton busy={isSubmitting}>{t.savePassword}</SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
