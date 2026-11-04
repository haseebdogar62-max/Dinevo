import { NextResponse, type NextRequest } from 'next/server';
import type { BffConfig } from './config';
import { clearSessionCookies } from './cookies';
import { forwardedHeaders, problem, sameOrigin, scrubTokens } from './http-util';
import { withAuth } from './with-auth';

type Ctx = { params: Promise<{ path: string[] }> };

const SEGMENT = /^[A-Za-z0-9._~:-]+$/;
const MAX_BODY = 1_000_000;

/** The few /auth endpoints a signed-in page may call. Sign-in, refresh and tenant switching have their own routes. */
const AUTH_ALLOWED: ReadonlyArray<{ method: string; pattern: RegExp }> = [
  { method: 'GET', pattern: /^auth\/sessions$/ },
  { method: 'DELETE', pattern: /^auth\/sessions\/[A-Za-z0-9-]+$/ },
  { method: 'POST', pattern: /^auth\/password\/change$/ },
  { method: 'POST', pattern: /^auth\/reauth$/ },
  { method: 'POST', pattern: /^auth\/logout-all$/ },
  { method: 'POST', pattern: /^auth\/mfa\/backup-codes\/regenerate$/ },
  { method: 'POST', pattern: /^auth\/mfa\/totp\/disable$/ },
];

/** Returns the API-relative path when the browser may call it, otherwise null. */
export function allowedPath(
  cfg: BffConfig,
  method: string,
  segments: readonly string[],
): string | null {
  if (segments.length === 0 || segments.length > 6) return null;
  if (!segments.every((s) => SEGMENT.test(s) && s !== '.' && s !== '..')) return null;
  const rel = segments.join('/');
  if (!cfg.proxyAllow.includes(segments[0] as string)) return null;
  if (segments[0] === 'auth')
    return AUTH_ALLOWED.some((a) => a.method === method && a.pattern.test(rel)) ? rel : null;
  return rel;
}

/**
 * Same-origin gateway from the browser to the API. The browser never holds a token: this route adds the
 * Authorization header from the HttpOnly cookie, refreshes when needed, and strips any token fields
 * from responses.
 */
export function createApiProxyRoute(cfg: BffConfig) {
  async function handle(req: NextRequest, ctx: Ctx): Promise<NextResponse> {
    if (!sameOrigin(req, cfg.trustedOrigins))
      return problem(403, 'forbidden', 'Cross-site request refused');
    const segments = (await ctx.params).path;
    const rel = allowedPath(cfg, req.method, segments);
    if (!rel) return problem(404, 'not_found', 'Not found');

    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const body = hasBody ? await req.text() : undefined;
    if (body && body.length > MAX_BODY)
      return problem(413, 'payload_too_large', 'Payload too large');
    const url = `${cfg.apiBaseUrl}/${rel}${req.nextUrl.search}`;

    const res = await withAuth(cfg, req, async (token) => {
      let upstream: Response;
      try {
        upstream = await fetch(url, {
          method: req.method,
          headers: {
            accept: 'application/json',
            authorization: `Bearer ${token}`,
            ...(body ? { 'content-type': 'application/json' } : {}),
            ...forwardedHeaders(req),
          },
          body: body || undefined,
          cache: 'no-store',
          signal: AbortSignal.timeout(20_000),
        });
      } catch {
        return problem(502, 'upstream_unavailable', 'The service is temporarily unavailable');
      }
      const out = (payload: BodyInit | null) =>
        new NextResponse(payload, {
          status: upstream.status,
          headers: {
            'cache-control': 'no-store',
            ...(upstream.headers.get('content-type')
              ? { 'content-type': upstream.headers.get('content-type') as string }
              : {}),
            ...(upstream.headers.get('retry-after')
              ? { 'retry-after': upstream.headers.get('retry-after') as string }
              : {}),
          },
        });
      if (upstream.status === 204 || upstream.status === 205) return out(null);
      const text = await upstream.text();
      try {
        return out(JSON.stringify(scrubTokens(JSON.parse(text))));
      } catch {
        return problem(502, 'bad_gateway', 'The service sent an unreadable response');
      }
    });

    if (res.ok && rel === 'auth/logout-all') clearSessionCookies(cfg, res);
    return res;
  }

  return { GET: handle, POST: handle, PUT: handle, PATCH: handle, DELETE: handle };
}
