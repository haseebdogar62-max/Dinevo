import { NextResponse, type NextRequest } from 'next/server';
import { ApiError } from '@cafeos/api-client';

/** RFC 9457 shaped body, so the browser handles BFF errors exactly like API errors. */
export function problem(
  status: number,
  code: string,
  title: string,
  extra: Record<string, unknown> = {},
): NextResponse {
  return NextResponse.json(
    { type: `urn:cafeos:problem:${code}`, title, status, code, requestId: 'bff', ...extra },
    {
      status,
      headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' },
    },
  );
}

export function fromApiError(e: ApiError): NextResponse {
  const res = problem(e.status === 0 ? 502 : e.status, e.code, e.message, {
    requestId: e.requestId ?? 'bff',
    ...(e.fieldErrors.length > 0 ? { errors: e.fieldErrors } : {}),
  });
  if (e.retryAfterSeconds !== null) res.headers.set('retry-after', String(e.retryAfterSeconds));
  return res;
}

export function json(body: unknown, init: { status?: number } = {}): NextResponse {
  return NextResponse.json(body, {
    status: init.status ?? 200,
    headers: { 'cache-control': 'no-store' },
  });
}

/**
 * CSRF defence in depth (cookies are already SameSite=Strict): state-changing requests must come from
 * our own origin. Browsers always send Origin on cross-origin POST; Sec-Fetch-Site covers the rest.
 */
export function sameOrigin(req: NextRequest): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  const site = req.headers.get('sec-fetch-site');
  return site === 'same-origin' || site === 'none';
}

/** Client details the API records for sessions and audit (the BFF is its direct caller). */
export function forwardedHeaders(req: NextRequest): Record<string, string> {
  const xff =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    undefined;
  const out: Record<string, string> = {};
  if (xff) out['x-forwarded-for'] = xff;
  const ua = req.headers.get('user-agent');
  if (ua) out['user-agent'] = ua;
  return out;
}

/** Only same-site relative paths are allowed as post-login destinations (no open redirect). */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (
    !next ||
    !next.startsWith('/') ||
    next.startsWith('//') ||
    next.includes('\\') ||
    next.includes('\n')
  )
    return fallback;
  if (next.startsWith('/api/')) return fallback;
  return next;
}

export const TOKEN_KEYS = new Set(['accessToken', 'refreshToken', 'mfaToken', 'enrollToken']);

/** Remove credentials from anything that is about to go to the browser. */
export function scrubTokens(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrubTokens);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([k]) => !TOKEN_KEYS.has(k))
        .map(([k, v]) => [k, scrubTokens(v)]),
    );
  }
  return value;
}
