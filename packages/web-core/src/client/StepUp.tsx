'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { ApiError } from '@cafeos/api-client';
import { Button, Modal, OtpInput, PasswordField } from '@cafeos/design-system';
import { useApi, useDescribeError } from './data';
import { useSession } from './session';
import { useT } from '../i18n';

interface StepUpValue {
  /** Runs `fn`. If the API asks for a fresh password confirmation, shows the dialog and retries once. */
  run: <T>(fn: () => Promise<T>) => Promise<T>;
}
const StepUpContext = createContext<StepUpValue | null>(null);

export function StepUpProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const api = useApi();
  const { me } = useSession();
  const describe = useDescribeError();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const mfa = me?.user.mfaEnabled ?? false;

  const ask = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setPassword('');
        setCode('');
        setError(null);
        setOpen(true);
      }),
    [],
  );

  const run = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      try {
        return await fn();
      } catch (e) {
        if (e instanceof ApiError && e.code === 'step_up_required') {
          if (!(await ask())) throw e;
          return fn();
        }
        throw e;
      }
    },
    [ask],
  );

  const finish = (ok: boolean) => {
    setOpen(false);
    resolver.current?.(ok);
    resolver.current = null;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.auth.reauth({ password, ...(mfa ? { code } : {}) });
      finish(true);
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  const value = useMemo(() => ({ run }), [run]);
  return (
    <StepUpContext.Provider value={value}>
      {children}
      <Modal
        open={open}
        onClose={() => finish(false)}
        size="sm"
        title={t('account.security.stepUpTitle')}
        description={t('account.security.stepUpBody')}
        footer={
          <>
            <Button intent="cancel" onClick={() => finish(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button
              intent="confirm"
              type="submit"
              form="stepup-form"
              loading={busy}
              disabled={!password || (mfa && code.length !== 6)}
            >
              {t('account.security.stepUpConfirm')}
            </Button>
          </>
        }
      >
        <form id="stepup-form" onSubmit={submit} className="cos-stack">
          <PasswordField
            label={t('common.password')}
            showLabel={t('common.showPassword')}
            hideLabel={t('common.hidePassword')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            data-autofocus=""
            required
          />
          {mfa ? (
            <OtpInput label={t('account.security.stepUpCode')} value={code} onChange={setCode} />
          ) : null}
          {error ? (
            <p className="cos-field__error" role="alert">
              {error}
            </p>
          ) : null}
        </form>
      </Modal>
    </StepUpContext.Provider>
  );
}

export function useStepUp(): StepUpValue {
  const v = useContext(StepUpContext);
  if (!v) throw new Error('useStepUp must be used inside <StepUpProvider>');
  return v;
}
