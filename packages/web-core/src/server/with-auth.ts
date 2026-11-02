import { NextResponse, type NextRequest } from 'next/server';
import { ApiError } from '@cafeos/api-client';
import type { AuthenticatedResponse } from '@cafeos/validation';
import type { BffConfig } from './config';
import { clearSessionCookies, cookieNames, setSessionCookies } from './cookies';
import { forwardedHeaders, fromApiError, problem } from './http-util';
import { refreshOnce } from './refresh';

/**
 * Runs `run(accessToken)` for a signed-in request. Refreshes the session when the access cookie has
 * expired (or the API answers 401), sets the new cookies on the response, and clears everything when
 * the refresh token is no longer valid.
 */
export async function withAuth(
  cfg: BffConfig,
  req: NextRequest,
  run: (accessToken: string) => Promise<NextResponse>,
): Promise<NextResponse> {
  const n = cookieNames(cfg);
  let at = req.cookies.get(n.at)?.value;
  const rt = req.cookies.get(n.rt)?.value;
  let refreshed: AuthenticatedResponse | null = null;

  const signedOut = () => {
    const res = problem(401, 'unauthenticated', 'Authentication required');
    clearSessionCookies(cfg, res);
    return res;
  };
  const doRefresh = async () => {
    if (!rt)
      throw new ApiError({
        status: 401,
        code: 'unauthenticated',
        title: 'Authentication required',
      });
    refreshed = await refreshOnce(cfg, rt, forwardedHeaders(req));
    at = refreshed.accessToken;
  };

  try {
    if (!at) await doRefresh();
    let res = await run(at as string);
    if (res.status === 401 && rt && !refreshed) {
      await doRefresh();
      res = await run(at as string);
    }
    if (refreshed) setSessionCookies(cfg, res, refreshed);
    return res;
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 401) return signedOut();
      return fromApiError(e);
    }
    return problem(500, 'internal_error', 'Something went wrong');
  }
}

export { NextResponse };
