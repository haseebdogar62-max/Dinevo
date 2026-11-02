'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, createCafeClient } from '@cafeos/api-client';
import { useT, type Paths, type CommonMessages, type DeepString, type Vars } from '../i18n';

/** The API through this app's same-origin gateway. No token is ever visible to the page. */
export function useApi() {
  return useMemo(() => createCafeClient({ baseUrl: '/api/cafeos' }), []);
}

export interface QueryState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  reload: () => Promise<void>;
}

function toApiError(e: unknown): ApiError {
  return e instanceof ApiError
    ? e
    : new ApiError({ status: 0, code: 'NETWORK_ERROR', title: 'Network error' });
}

/** Sends the visitor to sign-in when the session has ended. */
function leaveIfSignedOut(e: ApiError): void {
  if (e.status === 401 && typeof window !== 'undefined') {
    const next = encodeURIComponent(`${window.location.pathname}${window.location.search}`);
    window.location.assign(`/login?next=${next}`);
  }
}

/** Loads data when `deps` change. Keeps the previous data while reloading so lists do not flash. */
export function useQuery<T>(
  load: () => Promise<T>,
  deps: readonly unknown[],
  enabled = true,
): QueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(enabled);
  const loadRef = useRef(load);
  loadRef.current = load;
  const seq = useRef(0);

  const run = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    try {
      const value = await loadRef.current();
      if (mine === seq.current) {
        setData(value);
        setError(null);
      }
    } catch (e) {
      const err = toApiError(e);
      if (mine === seq.current) {
        setError(err);
        leaveIfSignedOut(err);
      }
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void run();
    return () => {
      seq.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, run, ...deps]);

  return { data, error, loading, reload: run };
}

type CommonKey = Paths<DeepString<CommonMessages>>;

/** Turns any failure into a sentence in the user's language. Never shows raw server text for known codes. */
export function useDescribeError() {
  const t = useT();
  return useCallback(
    (err: unknown): string => {
      const e = toApiError(err);
      if (e.code === 'NETWORK_ERROR' || e.status === 0) return t('errors.network');
      if (e.status === 429 || e.code === 'rate_limited') {
        return e.retryAfterSeconds !== null
          ? t('errors.rate_limited', { seconds: e.retryAfterSeconds })
          : t('errors.rate_limited_unknown');
      }
      const key = `errors.${e.code}` as CommonKey;
      const known = new Set<string>([
        'invalid_credentials',
        'mfa_invalid_code',
        'weak_password',
        'forbidden',
        'not_found',
        'conflict',
        'tenant_suspended',
        'validation_failed',
        'unauthenticated',
        'not_platform_staff',
        'not_restaurant_member',
        'invalid_token',
        'step_up_required',
        'internal_error',
        'upstream_unavailable',
      ]);
      if (known.has(e.code)) return t(key);
      if (e.code === 'invalid_refresh_token') return t('errors.unauthenticated');
      return t('errors.generic');
    },
    [t],
  );
}

/** Maps API field errors (`path` to message) so forms can show them under the right input. */
export function fieldErrorsOf(err: unknown): Record<string, string> {
  const e = err instanceof ApiError ? err : null;
  return Object.fromEntries((e?.fieldErrors ?? []).map((f) => [f.path, f.message]));
}

export type { Vars };
