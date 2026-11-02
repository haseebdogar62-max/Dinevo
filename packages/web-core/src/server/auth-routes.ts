import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { ApiError, createCafeClient } from '@cafeos/api-client';
import {
  forgotPasswordSchema,
  registerSchema,
  resetPasswordSchema,
  type AuthenticatedResponse,
} from '@cafeos/validation';
import type { BffConfig } from './config';
import {
  clearSessionCookies,
  cookieNames,
  readChallenge,
  setAccessCookie,
  setChallengeCookie,
  setSessionCookies,
} from './cookies';
import { forwardedHeaders, fromApiError, json, problem, safeNext, sameOrigin } from './http-util';
import { refreshOnce } from './refresh';
import { withAuth } from './with-auth';

const credentials = z.strictObject({
  email: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(256),
  tenantId: z.uuid().optional(),
});
const codeBody = z
  .strictObject({
    code: z
      .string()
      .regex(/^\d{6}$/)
      .optional(),
    backupCode: z.string().trim().min(8).max(32).optional(),
    tenantId: z.uuid().optional(),
  })
  .refine((v) => Boolean(v.code) !== Boolean(v.backupCode), {
    message: 'Send either a code or a backup code',
  });
const activateBody = z.strictObject({ code: z.string().regex(/^\d{6}$/) });
const switchBody = z.strictObject({ tenantId: z.uuid() });

const publicSession = (r: AuthenticatedResponse) => ({
  user: r.user,
  memberships: r.memberships,
  activeTenantId: r.activeTenantId,
});

type Ctx = { params: Promise<{ action: string[] }> };

/**
 * The browser's only way to sign in and out. Tokens are exchanged with the API here, on the server,
 * and stored in HttpOnly cookies; the JSON that reaches the page never contains a token.
 */
export function createAuthRoute(cfg: BffConfig) {
  const clientFor = (req: NextRequest, token?: string) =>
    createCafeClient({
      baseUrl: cfg.apiBaseUrl,
      headers: forwardedHeaders(req),
      accessToken: () => token,
    });

  /** Enforces who may use this app, then stores the session. */
  async function finishLogin(
    req: NextRequest,
    r: AuthenticatedResponse,
    extra: Record<string, unknown> = {},
  ) {
    const allowed =
      cfg.access === 'anyone' ||
      (cfg.access === 'platform-staff' && r.user.platformRole !== null) ||
      (cfg.access === 'restaurant-member' && r.memberships.length > 0);
    if (!allowed) {
      await clientFor(req, r.accessToken)
        .auth.logout()
        .catch(() => undefined);
      const res =
        cfg.access === 'platform-staff'
          ? problem(403, 'not_platform_staff', 'This account is not platform staff')
          : problem(403, 'not_restaurant_member', 'This account is not linked to a restaurant');
      clearSessionCookies(cfg, res);
      return res;
    }
    const res = json({ status: 'AUTHENTICATED', ...publicSession(r), ...extra });
    setSessionCookies(cfg, res, r);
    return res;
  }

  async function handle(req: NextRequest, ctx: Ctx): Promise<NextResponse> {
    if (!sameOrigin(req)) return problem(403, 'forbidden', 'Cross-site request refused');
    const action = (await ctx.params).action.join('/');
    const n = cookieNames(cfg);

    try {
      switch (`${req.method} ${action}`) {
        case 'POST login': {
          const b = credentials.parse(await req.json());
          const r = await clientFor(req).auth.login(b);
          if (r.status === 'MFA_REQUIRED') {
            const res = json({ status: r.status, methods: r.methods });
            setChallengeCookie(cfg, res, 'mfa', r.mfaToken);
            return res;
          }
          if (r.status === 'MFA_ENROLLMENT_REQUIRED') {
            const res = json({ status: r.status });
            setChallengeCookie(cfg, res, 'enroll', r.enrollToken);
            return res;
          }
          return finishLogin(req, r);
        }

        case 'POST mfa/verify': {
          const b = codeBody.parse(await req.json());
          const ch = readChallenge(cfg, req);
          if (ch?.kind !== 'mfa') return problem(401, 'unauthenticated', 'Sign in again');
          const r = await clientFor(req).auth.verifyMfa({ mfaToken: ch.token, ...b });
          return finishLogin(req, r);
        }

        case 'POST mfa/enroll': {
          const ch = readChallenge(cfg, req);
          if (ch?.kind === 'enroll') {
            const out = await clientFor(req, ch.token).auth.enrollTotp();
            return json(out);
          }
          return withAuth(cfg, req, async (token) =>
            json(await clientFor(req, token).auth.enrollTotp()),
          );
        }

        case 'POST mfa/activate': {
          const b = activateBody.parse(await req.json());
          const ch = readChallenge(cfg, req);
          if (ch?.kind === 'enroll') {
            const out = await clientFor(req, ch.token).auth.activateTotp({ code: b.code });
            if (!out.session)
              return problem(500, 'internal_error', 'Enrolment finished without a session');
            return finishLogin(req, out.session, { backupCodes: out.backupCodes });
          }
          return withAuth(cfg, req, async (token) => {
            const out = await clientFor(req, token).auth.activateTotp({ code: b.code });
            return json({ backupCodes: out.backupCodes });
          });
        }

        case 'POST logout': {
          const token = req.cookies.get(n.at)?.value;
          if (token)
            await clientFor(req, token)
              .auth.logout()
              .catch(() => undefined);
          const res = new NextResponse(null, { status: 204 });
          clearSessionCookies(cfg, res);
          return res;
        }

        case 'POST switch-tenant': {
          const b = switchBody.parse(await req.json());
          return withAuth(cfg, req, async (token) => {
            const out = await clientFor(req, token).auth.switchTenant(b.tenantId);
            const res = json({ activeTenantId: out.activeTenantId });
            setAccessCookie(cfg, res, out.accessToken, out.expiresIn);
            return res;
          });
        }

        case 'GET session':
          return withAuth(cfg, req, async (token) => json(await clientFor(req, token).me.get()));

        case 'GET refresh': {
          // Used by the page guard: an expired access cookie with a live refresh cookie lands here.
          const dest = new URL(
            safeNext(req.nextUrl.searchParams.get('next'), cfg.home),
            req.nextUrl.origin,
          );
          const rt = req.cookies.get(n.rt)?.value;
          const fail = () => {
            const res = NextResponse.redirect(new URL('/login', req.nextUrl.origin), 303);
            clearSessionCookies(cfg, res);
            return res;
          };
          if (!rt) return fail();
          try {
            const r = await refreshOnce(cfg, rt, forwardedHeaders(req));
            const res = NextResponse.redirect(dest, 303);
            setSessionCookies(cfg, res, r);
            return res;
          } catch {
            return fail();
          }
        }

        case 'POST forgot': {
          const b = forgotPasswordSchema.parse(await req.json());
          await clientFor(req).auth.forgotPassword(b);
          return new NextResponse(null, { status: 204 });
        }

        case 'POST reset': {
          const b = resetPasswordSchema.parse(await req.json());
          await clientFor(req).auth.resetPassword(b);
          return new NextResponse(null, { status: 204 });
        }

        case 'POST register': {
          if (cfg.access !== 'anyone') return problem(404, 'not_found', 'Not found');
          const b = registerSchema.parse(await req.json());
          return json(await clientFor(req).auth.register(b), { status: 202 });
        }

        default:
          return problem(404, 'not_found', 'Not found');
      }
    } catch (e) {
      if (e instanceof ApiError) return fromApiError(e);
      if (e instanceof z.ZodError) {
        return problem(400, 'validation_failed', 'Request validation failed', {
          errors: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        });
      }
      if (e instanceof SyntaxError) return problem(400, 'validation_failed', 'Malformed JSON body');
      return problem(500, 'internal_error', 'Something went wrong');
    }
  }

  return { GET: handle, POST: handle };
}
