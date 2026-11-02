'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { PLATFORM_ROLE_PERMISSIONS, type PlatformRole } from '@cafeos/shared-types';
import type { MeResponse, MembershipSummary } from '@cafeos/validation';
import { bff } from './bff';

type Status = 'loading' | 'ready' | 'signedOut';

interface SessionValue {
  status: Status;
  me: MeResponse | null;
  /** The restaurant the session is currently acting for (null for customers and platform staff). */
  membership: MembershipSummary | null;
  /** Whether the signed-in person holds a permission. Presentation only: the API enforces every permission. */
  can: (code: string) => boolean;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMe] = useState<MeResponse | null>(null);

  const reload = useCallback(async () => {
    try {
      setMe(await bff.session());
      setStatus('ready');
    } catch {
      setMe(null);
      setStatus('signedOut');
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);

  const signOut = useCallback(async () => {
    try {
      await bff.logout();
    } finally {
      window.location.assign('/login');
    }
  }, []);

  const value = useMemo<SessionValue>(() => {
    const active = me?.session.activeTenantId;
    const held = new Set<string>(me?.permissions ?? []);
    const platform = me?.platformRole
      ? (PLATFORM_ROLE_PERMISSIONS[me.platformRole as PlatformRole] ?? [])
      : [];
    for (const p of platform) held.add(p);
    return {
      status,
      me,
      membership: me?.memberships.find((m) => m.tenantId === active) ?? null,
      can: (code: string) => held.has(code),
      reload,
      signOut,
    };
  }, [status, me, reload, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(SessionContext);
  if (!v) throw new Error('useSession must be used inside <SessionProvider>');
  return v;
}
