import { NextResponse, type NextRequest } from 'next/server';
import type { BffConfig } from './config';
import { cookieNames } from './cookies';
import { securityHeaders } from './security-headers';

export interface PageGuardOptions {
  /** Paths anyone may open. Everything else needs a session (unless `protectedOnly` is set). */
  publicPaths?: readonly string[];
  /** When set, ONLY these path prefixes need a session (public marketing sites). */
  protectedOnly?: readonly string[];
  /** Signed-in people are sent home from these (login, register). */
  guestOnly?: readonly string[];
}

const matches = (p: string, list: readonly string[]) =>
  list.some((x) => p === x || p.startsWith(`${x}/`));

/**
 * The Next.js proxy for page navigations: sends signed-out visitors to /login, and silently refreshes an
 * expired access cookie through /api/auth/refresh. It only checks that a cookie exists: the API remains
 * the one place that decides whether a token is valid.
 */
export function createPageGuard(cfg: BffConfig, opts: PageGuardOptions = {}) {
  const n = cookieNames(cfg);
  const publicPaths = opts.publicPaths ?? [
    '/login',
    '/forgot-password',
    '/reset-password',
    '/accept-invite',
  ];
  const guestOnly = opts.guestOnly ?? ['/login'];

  const headers = securityHeaders(cfg.secure);
  const withHeaders = (res: NextResponse): NextResponse => {
    for (const h of headers) res.headers.set(h.key, h.value);
    return res;
  };

  return function guard(req: NextRequest): NextResponse {
    return withHeaders(decide(req));
  };

  function decide(req: NextRequest): NextResponse {
    const path = req.nextUrl.pathname;
    const signedIn = req.cookies.has(n.at);
    const canRefresh = req.cookies.has(n.rt);

    const needsSession = opts.protectedOnly
      ? matches(path, opts.protectedOnly)
      : !matches(path, publicPaths);
    if (!needsSession) {
      if (signedIn && matches(path, guestOnly))
        return NextResponse.redirect(new URL(cfg.home, req.url));
      return NextResponse.next();
    }
    if (signedIn) return NextResponse.next();

    const next = encodeURIComponent(`${path}${req.nextUrl.search}`);
    if (canRefresh)
      return NextResponse.redirect(new URL(`/api/auth/refresh?next=${next}`, req.url));
    return NextResponse.redirect(new URL(`/login?next=${next}`, req.url));
  }
}

/** Matcher that skips Next internals, API routes and files with an extension. */
export const PAGE_GUARD_MATCHER = ['/((?!api/|_next/|.*\\..*).*)'];
