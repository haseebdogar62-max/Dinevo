// @vitest-environment node
import { NextRequest, NextResponse } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bffConfig, parseTrustedOrigins } from './config';
import { clearSessionCookies, cookieNames, readChallenge, setSessionCookies } from './cookies';
import { redirectTo, safeNext, sameOrigin, scrubTokens } from './http-util';
import { allowedPath } from './proxy-route';
import { refreshOnce } from './refresh';
import { securityHeaders } from './security-headers';

const dev = (app: 'admin' | 'super' | 'customer') => bffConfig(app, { NODE_ENV: 'development' });
const prod = (app: 'admin' | 'super' | 'customer') =>
  bffConfig(app, { NODE_ENV: 'production', CAFEOS_API_URL: 'https://api.example.com/api/v1/' });

const req = (method: string, headers: Record<string, string> = {}) =>
  new NextRequest('https://admin.example.com/api/x', { method, headers });

describe('safeNext (no open redirect)', () => {
  it('keeps same-site relative paths', () => {
    expect(safeNext('/branches?x=1', '/')).toBe('/branches?x=1');
  });
  it.each([
    null,
    undefined,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/ok\nSet-Cookie: x',
    '/api/cafeos/me',
    'javascript:alert(1)',
  ])('falls back for %j', (value) => {
    expect(safeNext(value as string | null | undefined, '/home')).toBe('/home');
  });
});

describe('scrubTokens (nothing credential-like reaches the browser)', () => {
  it('removes token fields at any depth and keeps everything else', () => {
    const input = {
      status: 'AUTHENTICATED',
      accessToken: 'a',
      refreshToken: 'r',
      user: { id: '1', mfaToken: 'm', nested: [{ enrollToken: 'e', keep: 1 }] },
      list: [{ accessToken: 'x', name: 'n' }],
    };
    expect(scrubTokens(input)).toEqual({
      status: 'AUTHENTICATED',
      user: { id: '1', nested: [{ keep: 1 }] },
      list: [{ name: 'n' }],
    });
  });
  it('passes primitives through', () => {
    expect(scrubTokens('text')).toBe('text');
    expect(scrubTokens(null)).toBeNull();
    expect(scrubTokens(3)).toBe(3);
  });
});

describe('redirectTo (works behind any proxy)', () => {
  it('sends a relative Location so the browser keeps the address it used', () => {
    const res = redirectTo('/login');
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/login');
  });
  it('refuses anything that is not a same-site path', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'login', ''])
      expect(() => redirectTo(bad)).toThrow();
  });
});

describe('sameOrigin (CSRF defence in depth)', () => {
  it('lets reads through', () => {
    expect(sameOrigin(req('GET'))).toBe(true);
    expect(sameOrigin(req('HEAD'))).toBe(true);
  });
  it('accepts a write from our own origin', () => {
    expect(
      sameOrigin(req('POST', { origin: 'https://admin.example.com', host: 'admin.example.com' })),
    ).toBe(true);
  });
  it('prefers x-forwarded-host (behind a proxy)', () => {
    expect(
      sameOrigin(
        req('POST', {
          origin: 'https://admin.example.com',
          host: 'internal:3001',
          'x-forwarded-host': 'admin.example.com',
        }),
      ),
    ).toBe(true);
  });
  it('refuses a write from another origin, a different port or a malformed Origin', () => {
    expect(
      sameOrigin(req('POST', { origin: 'https://evil.example', host: 'admin.example.com' })),
    ).toBe(false);
    expect(
      sameOrigin(
        req('DELETE', { origin: 'https://admin.example.com:8443', host: 'admin.example.com' }),
      ),
    ).toBe(false);
    expect(sameOrigin(req('PATCH', { origin: 'not a url', host: 'admin.example.com' }))).toBe(
      false,
    );
  });
  it('a proxy that reports localhost (GitHub Codespaces) works only for origins on the trusted list', () => {
    const viaProxy = {
      origin: 'https://cs-3001.app.github.dev',
      host: 'localhost:3001',
      'x-forwarded-host': 'localhost:3001',
    };
    expect(sameOrigin(req('POST', viaProxy))).toBe(false);
    expect(sameOrigin(req('POST', viaProxy), ['https://cs-3001.app.github.dev'])).toBe(true);
    expect(
      sameOrigin(req('POST', { ...viaProxy, origin: 'https://evil.example' }), [
        'https://cs-3001.app.github.dev',
      ]),
    ).toBe(false);
    expect(
      sameOrigin(req('POST', { ...viaProxy, origin: 'null' }), ['https://cs-3001.app.github.dev']),
    ).toBe(false);
  });
  it('without Origin it relies on Sec-Fetch-Site', () => {
    expect(sameOrigin(req('POST', { 'sec-fetch-site': 'same-origin' }))).toBe(true);
    expect(sameOrigin(req('POST', { 'sec-fetch-site': 'none' }))).toBe(true);
    expect(sameOrigin(req('POST', { 'sec-fetch-site': 'cross-site' }))).toBe(false);
    expect(sameOrigin(req('POST', { 'sec-fetch-site': 'same-site' }))).toBe(false);
    expect(sameOrigin(req('POST'))).toBe(false);
  });
});

describe('cookies', () => {
  it('uses different names per app so apps on one host cannot clash, and the __Host- prefix in production', () => {
    expect(cookieNames(dev('admin'))).toEqual({
      at: 'cos_admin_at',
      rt: 'cos_admin_rt',
      ch: 'cos_admin_ch',
    });
    expect(cookieNames(dev('super')).at).toBe('cos_super_at');
    expect(cookieNames(prod('customer')).rt).toBe('__Host-cos_customer_rt');
  });

  it('session cookies are HttpOnly, SameSite=Strict, Path=/ (Secure in production only)', () => {
    for (const [cfg, secure] of [
      [dev('admin'), false],
      [prod('admin'), true],
    ] as const) {
      const res = NextResponse.next();
      setSessionCookies(cfg, res, { accessToken: 'AT', refreshToken: 'RT', expiresIn: 900 });
      const n = cookieNames(cfg);
      for (const name of [n.at, n.rt]) {
        const c = res.cookies.get(name);
        expect(c?.httpOnly, name).toBe(true);
        expect(c?.sameSite, name).toBe('strict');
        expect(c?.path, name).toBe('/');
        expect(c?.secure ?? false, name).toBe(secure);
        expect(c?.domain, name).toBeUndefined();
      }
      expect(res.cookies.get(n.at)?.value).toBe('AT');
      expect(res.cookies.get(n.at)?.maxAge).toBe(895); // a little shorter than the token itself
      expect(res.cookies.get(n.rt)?.maxAge).toBeGreaterThan(86_400);
    }
  });

  it('never gives the access cookie a lifetime below 30 seconds', () => {
    const res = NextResponse.next();
    setSessionCookies(dev('admin'), res, { accessToken: 'AT', refreshToken: 'RT', expiresIn: 10 });
    expect(res.cookies.get('cos_admin_at')?.maxAge).toBe(30);
  });

  it('sign-out empties all three cookies', () => {
    const res = NextResponse.next();
    clearSessionCookies(dev('admin'), res);
    for (const name of ['cos_admin_at', 'cos_admin_rt', 'cos_admin_ch']) {
      expect(res.cookies.get(name)?.value).toBe('');
      expect(res.cookies.get(name)?.maxAge).toBe(0);
    }
  });

  it('reads a pending MFA challenge and rejects a tampered one', () => {
    const cfg = dev('admin');
    const ok = new NextRequest('http://localhost/x', {
      headers: { cookie: 'cos_admin_ch=mfa:abc:def' },
    });
    expect(readChallenge(cfg, ok)).toEqual({ kind: 'mfa', token: 'abc:def' });
    const enroll = new NextRequest('http://localhost/x', {
      headers: { cookie: 'cos_admin_ch=enroll:tok' },
    });
    expect(readChallenge(cfg, enroll)).toEqual({ kind: 'enroll', token: 'tok' });
    const bad = new NextRequest('http://localhost/x', {
      headers: { cookie: 'cos_admin_ch=admin:tok' },
    });
    expect(readChallenge(cfg, bad)).toBeNull();
    const none = new NextRequest('http://localhost/x');
    expect(readChallenge(cfg, none)).toBeNull();
  });
});

describe('gateway allow-list (allowedPath)', () => {
  it('each app reaches only its own API areas', () => {
    expect(allowedPath(dev('customer'), 'GET', ['me'])).toBe('me');
    expect(allowedPath(dev('customer'), 'GET', ['branches'])).toBeNull();
    expect(allowedPath(dev('customer'), 'GET', ['platform', 'tenants'])).toBeNull();

    expect(allowedPath(dev('admin'), 'GET', ['branches'])).toBe('branches');
    expect(allowedPath(dev('admin'), 'PATCH', ['staff', '123'])).toBe('staff/123');
    expect(allowedPath(dev('admin'), 'GET', ['platform', 'tenants'])).toBeNull();

    expect(allowedPath(dev('super'), 'GET', ['platform', 'tenants'])).toBe('platform/tenants');
    expect(allowedPath(dev('super'), 'GET', ['branches'])).toBeNull();
    expect(allowedPath(dev('super'), 'GET', ['staff'])).toBeNull();
  });

  it('within /auth only a few signed-in actions pass; sign-in, refresh and tenant switch do not', () => {
    const cfg = dev('admin');
    expect(allowedPath(cfg, 'GET', ['auth', 'sessions'])).toBe('auth/sessions');
    expect(allowedPath(cfg, 'DELETE', ['auth', 'sessions', 'abc-123'])).toBe(
      'auth/sessions/abc-123',
    );
    expect(allowedPath(cfg, 'POST', ['auth', 'password', 'change'])).toBe('auth/password/change');
    expect(allowedPath(cfg, 'POST', ['auth', 'logout-all'])).toBe('auth/logout-all');
    expect(allowedPath(cfg, 'POST', ['auth', 'login'])).toBeNull();
    expect(allowedPath(cfg, 'POST', ['auth', 'refresh'])).toBeNull();
    expect(allowedPath(cfg, 'POST', ['auth', 'switch-tenant'])).toBeNull();
    expect(allowedPath(cfg, 'POST', ['auth', 'mfa', 'verify'])).toBeNull();
    expect(allowedPath(cfg, 'GET', ['auth', 'password', 'change'])).toBeNull(); // wrong method
  });

  it('rejects path tricks, empty and over-long paths', () => {
    const cfg = dev('admin');
    expect(allowedPath(cfg, 'GET', [])).toBeNull();
    expect(allowedPath(cfg, 'GET', ['..', 'health'])).toBeNull();
    expect(allowedPath(cfg, 'GET', ['branches', '.'])).toBeNull();
    expect(allowedPath(cfg, 'GET', ['me/../auth/sessions'])).toBeNull();
    expect(allowedPath(cfg, 'GET', ['me%2F..%2Fauth'])).toBeNull();
    expect(allowedPath(cfg, 'GET', ['branches', 'a b'])).toBeNull();
    expect(allowedPath(cfg, 'GET', ['branches', 'a', 'b', 'c', 'd', 'e', 'f'])).toBeNull();
  });
});

describe('bffConfig', () => {
  it('defaults to the local API in development and trims a trailing slash', () => {
    expect(dev('admin').apiBaseUrl).toBe('http://127.0.0.1:4000/api/v1');
    expect(dev('admin').secure).toBe(false);
    expect(prod('admin').apiBaseUrl).toBe('https://api.example.com/api/v1');
    expect(prod('admin').secure).toBe(true);
  });
  it('refuses a non-HTTP address in production', () => {
    expect(() =>
      bffConfig('admin', { NODE_ENV: 'production', CAFEOS_API_URL: 'ftp://x.example/api' }),
    ).toThrow();
  });
  it('sets who may keep a session in each app', () => {
    expect(dev('super').access).toBe('platform-staff');
    expect(dev('admin').access).toBe('restaurant-member');
    expect(dev('customer').access).toBe('anyone');
  });
});

describe('security headers', () => {
  const value = (prodMode: boolean, key: string) =>
    securityHeaders(prodMode).find((h) => h.key === key)?.value;
  it('always forbid framing, sniffing and plugins', () => {
    for (const p of [false, true]) {
      expect(value(p, 'Content-Security-Policy')).toContain("frame-ancestors 'none'");
      expect(value(p, 'Content-Security-Policy')).toContain("object-src 'none'");
      expect(value(p, 'Content-Security-Policy')).toContain("connect-src 'self'");
      expect(value(p, 'X-Frame-Options')).toBe('DENY');
      expect(value(p, 'X-Content-Type-Options')).toBe('nosniff');
      expect(value(p, 'Permissions-Policy')).toContain('payment=()');
    }
  });
  it('HSTS and no eval only in production', () => {
    expect(value(true, 'Strict-Transport-Security')).toContain('max-age=');
    expect(value(false, 'Strict-Transport-Security')).toBeUndefined();
    expect(value(true, 'Content-Security-Policy')).not.toContain('unsafe-eval');
    expect(value(false, 'Content-Security-Policy')).toContain('unsafe-eval');
  });
});

describe('refreshOnce (refresh tokens are single-use)', () => {
  const session = (n: number) => ({
    status: 'AUTHENTICATED',
    accessToken: `at-${n}`,
    refreshToken: `rt-${n}`,
    tokenType: 'Bearer',
    expiresIn: 900,
    activeTenantId: null,
    user: {
      id: 'u',
      email: 'a@b.test',
      displayName: 'A',
      locale: 'en',
      mfaEnabled: true,
      platformRole: null,
    },
    memberships: [],
  });

  afterEach(() => vi.unstubAllGlobals());

  it('several simultaneous callers with the same token cause exactly one API call and share the answer', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 20));
      return new Response(JSON.stringify(session(1)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    const cfg = dev('admin');
    const [a, b, c] = await Promise.all([
      refreshOnce(cfg, 'token-A', {}),
      refreshOnce(cfg, 'token-A', {}),
      refreshOnce(cfg, 'token-A', {}),
    ]);
    expect(calls).toBe(1);
    expect(a.accessToken).toBe('at-1');
    expect(b).toBe(a);
    expect(c).toBe(a);
    // A late request that still carries the old token gets the remembered result, not a second (reuse-triggering) call.
    const late = await refreshOnce(cfg, 'token-A', {});
    expect(late.refreshToken).toBe('rt-1');
    expect(calls).toBe(1);
  });

  it('different tokens are refreshed separately', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async () => {
      calls++;
      return new Response(JSON.stringify(session(calls)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    const cfg = dev('admin');
    await Promise.all([refreshOnce(cfg, 'token-B', {}), refreshOnce(cfg, 'token-C', {})]);
    expect(calls).toBe(2);
  });

  it('a rejected token is not retried against the API', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async () => {
      calls++;
      return new Response(
        JSON.stringify({
          type: 'x',
          title: 'Invalid',
          status: 401,
          code: 'invalid_refresh_token',
          requestId: 'r',
        }),
        { status: 401, headers: { 'content-type': 'application/problem+json' } },
      );
    });
    const cfg = dev('admin');
    await expect(refreshOnce(cfg, 'token-D', {})).rejects.toMatchObject({ status: 401 });
    await expect(refreshOnce(cfg, 'token-D', {})).rejects.toMatchObject({ status: 401 });
    expect(calls).toBe(1);
  });

  it('a network failure may be retried', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', async () => {
      calls++;
      if (calls === 1) throw new TypeError('fetch failed');
      return new Response(JSON.stringify(session(2)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    const cfg = dev('admin');
    await expect(refreshOnce(cfg, 'token-E', {})).rejects.toBeDefined();
    await new Promise((r) => setTimeout(r, 0)); // let the failure handler clear the entry
    const ok = await refreshOnce(cfg, 'token-E', {});
    expect(ok.accessToken).toBe('at-2');
    expect(calls).toBe(2);
  });
});

describe('CAFEOS_TRUSTED_ORIGINS', () => {
  it('is empty by default and reaches the config of every app', () => {
    expect(dev('admin').trustedOrigins).toEqual([]);
    const env = {
      NODE_ENV: 'development',
      CAFEOS_TRUSTED_ORIGINS: 'https://a.example, https://b.example:8443/',
    };
    for (const app of ['admin', 'super', 'customer'] as const)
      expect(bffConfig(app, env).trustedOrigins).toEqual([
        'https://a.example',
        'https://b.example:8443',
      ]);
  });
  it('takes exact http(s) origins only, and a bad value stops the app', () => {
    expect(parseTrustedOrigins(undefined)).toEqual([]);
    expect(parseTrustedOrigins(' , ')).toEqual([]);
    for (const bad of [
      '*',
      'https://*.example.com',
      'not a url',
      'ftp://x.example',
      'javascript:alert(1)',
    ])
      expect(() => parseTrustedOrigins(bad)).toThrow(/CAFEOS_TRUSTED_ORIGINS/);
  });
});
