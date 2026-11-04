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

/**
 * Redirect with a RELATIVE Location. The app only knows the address it listens on (localhost:3001), not the
 * address the browser used (a reverse proxy, a Codespaces URL, the real domain), so an absolute URL built from
 * the request points at the wrong host. The browser resolves a relative Location against the address it asked for.
 * Only same-site paths are accepted ("/x", never "//x" or a full URL).
 */
export function redirectTo(path: string, status: 303 | 307 = 303): NextResponse {
  if (!/^\/(?![/\\])/.test(path)) throw new Error('redirectTo only takes a same-site path');
  return new NextResponse(null, {
    status,
    headers: { location: path, 'cache-control': 'no-store' },
  });
}

export function json(body: unknown, init: { status?: number } = {}): NextResponse {
  return NextResponse.json(body, {
    status: init.status ?? 200,
    headers: { 'cache-control': 'no-store' },
  });
}

/**
 * CSRF defence in depth (cookies are already SameSite=Strict): state-changing requests must come from
 * our own origin: Sec-Fetch-Site "same-origin", else an Origin that matches the host we were addressed on.
 */
export function sameOrigin(req: NextRequest): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  // Fetch Metadata: the BROWSER states whether the request came from the very site it is addressed to, and no web page
  // can forge it. It survives proxies that rewrite Host and Origin: GitHub Codespaces sends `Origin: https://localhost:<port>`
  // for a page at https://<name>-<port>.app.github.dev, which the Origin/host comparison below would refuse.
  if (req.headers.get('sec-fetch-site') === 'same-origin') return true;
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
