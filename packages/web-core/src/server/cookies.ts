import type { NextRequest, NextResponse } from 'next/server';
import type { BffConfig } from './config';

/** Per-app names: browsers share cookies across localhost ports, so the three apps must not collide. */
export function cookieNames(cfg: BffConfig) {
  const p = `${cfg.secure ? '__Host-' : ''}cos_${cfg.app}_`;
  return { at: `${p}at`, rt: `${p}rt`, ch: `${p}ch` } as const;
}

const base = (cfg: BffConfig) => ({
  httpOnly: true,
  secure: cfg.secure,
  sameSite: 'strict' as const,
  path: '/',
});

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/** Access and refresh tokens live only in HttpOnly cookies. JavaScript in the page can never read them. */
export function setSessionCookies(cfg: BffConfig, res: NextResponse, t: SessionTokens): void {
  const n = cookieNames(cfg);
  res.cookies.set(n.at, t.accessToken, { ...base(cfg), maxAge: Math.max(30, t.expiresIn - 5) });
  res.cookies.set(n.rt, t.refreshToken, { ...base(cfg), maxAge: 60 * 60 * 24 * 30 });
  res.cookies.delete(n.ch);
}

export function setAccessCookie(
  cfg: BffConfig,
  res: NextResponse,
  accessToken: string,
  expiresIn: number,
): void {
  res.cookies.set(cookieNames(cfg).at, accessToken, {
    ...base(cfg),
    maxAge: Math.max(30, expiresIn - 5),
  });
}

export type ChallengeKind = 'mfa' | 'enroll';

/** The short-lived MFA challenge token between password and code entry. */
export function setChallengeCookie(
  cfg: BffConfig,
  res: NextResponse,
  kind: ChallengeKind,
  token: string,
): void {
  res.cookies.set(cookieNames(cfg).ch, `${kind}:${token}`, { ...base(cfg), maxAge: 600 });
}

export function readChallenge(
  cfg: BffConfig,
  req: NextRequest,
): { kind: ChallengeKind; token: string } | null {
  const raw = req.cookies.get(cookieNames(cfg).ch)?.value;
  if (!raw) return null;
  const i = raw.indexOf(':');
  const kind = raw.slice(0, i);
  if ((kind !== 'mfa' && kind !== 'enroll') || i < 0) return null;
  return { kind, token: raw.slice(i + 1) };
}

export function clearSessionCookies(cfg: BffConfig, res: NextResponse): void {
  const n = cookieNames(cfg);
  for (const name of [n.at, n.rt, n.ch]) res.cookies.set(name, '', { ...base(cfg), maxAge: 0 });
}
