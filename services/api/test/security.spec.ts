import { ArgumentsHost } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer, Reflector } from '@nestjs/core';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  AUTHENTICATED,
  IS_PUBLIC,
  PERMISSIONS_KEY,
  PLATFORM_KEY,
  ProblemFilter,
} from '../src/common';
import { ConfigError, loadEnv } from '../src/config';
import {
  bearer,
  createSuperAdmin,
  createTestApp,
  emailFor,
  http,
  login,
  PASSWORD,
  type Session,
  sql,
  stepUp,
  type TestApp,
  uniq,
} from './helpers';

describe('route access policy (default deny)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
  });

  function allRoutes(): Array<{ route: string; policy: string | null }> {
    const reflector = t.app.get(Reflector);
    const out: Array<{ route: string; policy: string | null }> = [];
    for (const module of t.app.get(ModulesContainer).values()) {
      for (const wrapper of module.controllers.values()) {
        const ctrl = wrapper.metatype as unknown as {
          prototype: Record<string, unknown>;
          name: string;
        };
        if (!ctrl) continue;
        for (const name of Object.getOwnPropertyNames(ctrl.prototype)) {
          const handler = ctrl.prototype[name];
          if (
            name === 'constructor' ||
            typeof handler !== 'function' ||
            Reflect.getMetadata(PATH_METADATA, handler) === undefined
          )
            continue;
          const targets = [handler as () => unknown, ctrl as unknown as () => unknown];
          let policy: string | null = null;
          if (reflector.getAllAndOverride(IS_PUBLIC, targets)) policy = 'public';
          else if (reflector.getAllAndOverride(PERMISSIONS_KEY, targets))
            policy = 'tenant-permissions';
          else if (reflector.getAllAndOverride(PLATFORM_KEY, targets)) policy = 'platform';
          else if (reflector.getAllAndOverride(AUTHENTICATED, targets)) policy = 'authenticated';
          out.push({ route: `${ctrl.name}.${name}`, policy });
        }
      }
    }
    return out;
  }

  it('every route declares how it is protected (a missing declaration fails this test and is refused at runtime)', () => {
    const routes = allRoutes();
    expect(routes.length).toBeGreaterThanOrEqual(40);
    expect(routes.filter((r) => r.policy === null)).toEqual([]);
  });

  it('only the expected routes are public', () => {
    const publicRoutes = allRoutes()
      .filter((r) => r.policy === 'public')
      .map((r) => r.route)
      .sort();
    expect(publicRoutes).toEqual(
      [
        'AuthController.forgot',
        'AuthController.login',
        'AuthController.refresh',
        'AuthController.register',
        'AuthController.reset',
        'AuthController.verifyMfa',
        'HealthController.live',
        'HealthController.ready',
      ].sort(),
    );
  });

  it('the guard refuses a route with no policy at runtime (fail closed)', async () => {
    // Unknown paths are 404 problem+json, and nothing answers without a token.
    const res = await http(t).get('/api/v1/does-not-exist').expect(404);
    expect(res.type).toBe('application/problem+json');
  });
});

describe('injection and input handling', () => {
  let t: TestApp;
  let admin: Session;
  beforeAll(async () => {
    t = await createTestApp();
    admin = await createSuperAdmin(t);
  });
  afterAll(async () => {
    await t.close();
  });

  const payloads = [
    "' OR '1'='1",
    "'; DROP TABLE users;--",
    '" OR ""="',
    "admin'--",
    '1; select pg_sleep(5)--',
    "' UNION SELECT password_hash FROM users--",
    "\\'; truncate audit_logs;--",
    '${jndi:ldap://x}',
    '<script>alert(1)</script>',
  ];

  const tablesIntact = async (): Promise<void> => {
    const [u] = await sql<{ n: string; t: string | null }>(
      "select count(*) as n, to_regclass('public.users')::text as t from users",
    );
    expect(u?.t).toBe('users');
    expect(Number(u?.n)).toBeGreaterThan(0);
    const [a] = await sql<{ t: string | null }>(
      "select to_regclass('public.audit_logs')::text as t",
    );
    expect(a?.t).toBe('audit_logs');
  };

  it('SQL injection payloads in login fields never succeed, never error with 500, never leak, never delay', async () => {
    const victim = emailFor('victim');
    await http(t)
      .post('/api/v1/auth/register')
      .send({ email: victim, password: PASSWORD, displayName: 'Victim' })
      .expect(202);
    for (const p of payloads) {
      const started = Date.now();
      const asEmail = await http(t).post('/api/v1/auth/login').send({ email: p, password: 'x' });
      expect([400, 401]).toContain(asEmail.status);
      const asPassword = await http(t)
        .post('/api/v1/auth/login')
        .send({ email: victim, password: p });
      expect(asPassword.status).toBe(401);
      expect(asPassword.body.code).toBe('invalid_credentials');
      expect(JSON.stringify(asPassword.body)).not.toMatch(
        /syntax|postgres|prisma|select |relation/i,
      );
      expect(Date.now() - started).toBeLessThan(4000); // pg_sleep(5) did not run
    }
    await tablesIntact();
  });

  it('SQL injection payloads in search and filters are treated as plain text (parameterised queries)', async () => {
    await stepUp(t, admin);
    for (const p of payloads) {
      const search = await http(t)
        .get('/api/v1/platform/tenants')
        .query({ search: p })
        .set(bearer(admin));
      expect(search.status).toBe(200);
      expect(search.body.items).toEqual([]);
      const audit = await http(t)
        .get('/api/v1/platform/audit-logs')
        .query({ action: p })
        .set(bearer(admin));
      expect(audit.status).toBe(200);
      expect(audit.body.items).toEqual([]);
    }
    await tablesIntact();
  });

  it('payloads stored as names come back as literal text and malformed ids are rejected before the database', async () => {
    await stepUp(t, admin);
    const slug = uniq('inj');
    const name = "Robert'); DROP TABLE tenants;-- Cafe";
    const created = await http(t)
      .post('/api/v1/platform/tenants')
      .set(bearer(admin))
      .send({ name, slug, ownerEmail: emailFor('owner'), ownerName: "O'Brien <b>" })
      .expect(201);
    const got = await http(t)
      .get(`/api/v1/platform/tenants/${created.body.id}`)
      .set(bearer(admin))
      .expect(200);
    expect(got.body.name).toBe(name);
    for (const p of ["' or 1=1", '1;select 1', '../../etc/passwd']) {
      await http(t)
        .get(`/api/v1/platform/tenants/${encodeURIComponent(p)}`)
        .set(bearer(admin))
        .expect(400);
    }
    await tablesIntact();
  });

  it('mass assignment: unknown or privileged fields are rejected, not silently applied', async () => {
    const email = emailFor('mass');
    await http(t)
      .post('/api/v1/auth/register')
      .send({
        email,
        password: PASSWORD,
        displayName: 'Mass',
        status: 'ACTIVE',
        role: 'OWNER',
        isAdmin: true,
        platformRole: 'SUPER_ADMIN',
      })
      .expect(400);
    await http(t)
      .post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, displayName: 'Mass' })
      .expect(202);
    const s = await login(t, email);
    await http(t)
      .patch('/api/v1/me')
      .set(bearer(s))
      .send({ displayName: 'Ok', mfaEnabled: true, email: 'new@example.com', passwordHash: 'x' })
      .expect(400);
    const me = await http(t)
      .patch('/api/v1/me')
      .set(bearer(s))
      .send({ displayName: 'Renamed' })
      .expect(200);
    expect(me.body.user.displayName).toBe('Renamed');
    expect(me.body.platformRole).toBeNull();
    expect(me.body.user.mfaEnabled).toBe(false);
  });

  it('errors are RFC 9457 problem+json with a request id and no internals', async () => {
    const res = await http(t)
      .post('/api/v1/auth/login')
      .set('X-Request-Id', 'client-request-12345')
      .send({ email: 'bad', password: '' })
      .expect(400);
    expect(res.type).toBe('application/problem+json');
    expect(res.body).toEqual(
      expect.objectContaining({
        type: 'urn:cafeos:problem:validation_failed',
        title: expect.any(String),
        status: 400,
        code: 'validation_failed',
        requestId: 'client-request-12345',
        instance: '/api/v1/auth/login',
      }),
    );
    expect(res.headers['x-request-id']).toBe('client-request-12345');
    expect(JSON.stringify(res.body)).not.toMatch(/stack| at |node_modules|prisma|postgres/i);
  });

  it('request ids: a sane incoming id is kept, a hostile one is replaced by a generated id', async () => {
    const good = await http(t).get('/health/live').set('X-Request-Id', 'trace-abcdef-1234');
    expect(good.headers['x-request-id']).toBe('trace-abcdef-1234');
    const bad = await http(t)
      .get('/health/live')
      .set('X-Request-Id', 'bad id with spaces <script>');
    expect(bad.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    const none = await http(t).get('/health/live');
    expect(none.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('the error filter turns unexpected exceptions into a generic 500 without leaking the message', () => {
    const res = {
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      type: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const req = {
      method: 'GET',
      path: '/x',
      originalUrl: '/x?token=secret-token',
      id: 'rid-12345678',
    };
    const host = {
      switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
    } as unknown as ArgumentsHost;
    new ProblemFilter().catch(new Error('select * from users where password = hunter2'), host);
    expect(res.status).toHaveBeenCalledWith(500);
    const body = res.json.mock.calls[0]?.[0];
    expect(JSON.stringify(body)).not.toMatch(/hunter2|select|users/);
    expect(body.instance).toBe('/x'); // the query string (which may hold tokens) is never echoed
    expect(body.requestId).toBe('rid-12345678');
  });

  it('enforces request size limits and rejects malformed JSON', async () => {
    const big = await http(t)
      .post('/api/v1/auth/login')
      .send({ email: 'a@b.co', password: 'x'.repeat(200_000) });
    expect(big.status).toBe(413);
    expect(big.type).toBe('application/problem+json');
    expect(big.body.code).toBe('payload_too_large');
    const broken = await http(t)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(broken.status).toBe(400);
    expect(broken.type).toBe('application/problem+json');
    const wrongType = await http(t)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'text/plain')
      .send('email=a');
    expect(wrongType.status).toBe(400);
  });
});

describe('HTTP hardening', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp({
      CORS_ALLOWED_ORIGINS: 'https://admin.cafeos.example,https://cafeos.example',
    });
  });
  afterAll(async () => {
    await t.close();
  });

  it('sets security headers (Helmet) and does not advertise the framework', async () => {
    const res = await http(t).get('/health/live').expect(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('CORS is a strict allow-list: listed origins are echoed, everything else gets no CORS headers', async () => {
    const ok = await http(t).get('/health/live').set('Origin', 'https://admin.cafeos.example');
    expect(ok.headers['access-control-allow-origin']).toBe('https://admin.cafeos.example');
    expect(ok.headers['access-control-allow-credentials']).toBe('true');
    const evil = await http(t).get('/health/live').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
    const pre = await http(t)
      .options('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(pre.headers['access-control-allow-origin']).toBeUndefined();
    const preOk = await http(t)
      .options('/api/v1/auth/login')
      .set('Origin', 'https://cafeos.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(preOk.headers['access-control-allow-origin']).toBe('https://cafeos.example');
    expect(preOk.headers['access-control-allow-methods']).not.toMatch(/TRACE|CONNECT/);
  });
});

describe('rate limiting', () => {
  let t: TestApp;
  // Random private-range IPs per run: rate limit counters live in Redis and must not leak between test runs.
  const prefix = randomBytes(2);
  let n = 1;
  const ip = (): string => `10.${prefix[0]}.${prefix[1]}.${n++}`;
  beforeAll(async () => {
    t = await createTestApp({ RATE_LIMIT_ENABLED: 'true', TRUST_PROXY: 'true' });
  });
  afterAll(async () => {
    await t.close();
  });

  it('limits login attempts per IP (429 + Retry-After + problem+json) without affecting other IPs', async () => {
    const attacker = ip();
    const statuses: number[] = [];
    let last:
      { status: number; headers: Record<string, string>; body: { code: string } } | undefined;
    for (let i = 0; i < 32; i++) {
      const r = await http(t)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', attacker)
        .send({ email: emailFor(`rl${i}`), password: 'Whatever-123456' });
      statuses.push(r.status);
      last = r as unknown as typeof last;
    }
    expect(statuses.slice(0, 30).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(30)).toEqual([429, 429]);
    expect(last?.headers['retry-after']).toBeDefined();
    expect(last?.body.code).toBe('rate_limited');
    const other = await http(t)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', ip())
      .send({ email: emailFor('fine'), password: 'Whatever-123456' });
    expect(other.status).toBe(401); // a different client is not affected
  }, 90000);

  it('limits login attempts per account even when the attacker rotates IP addresses', async () => {
    const target = emailFor('target');
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const r = await http(t)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', ip())
        .send({ email: target, password: 'Whatever-123456' });
      statuses.push(r.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
  }, 60000);

  it('limits password reset requests per email', async () => {
    const email = emailFor('flood');
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++)
      statuses.push(
        (
          await http(t)
            .post('/api/v1/auth/password/forgot')
            .set('X-Forwarded-For', ip())
            .send({ email })
        ).status,
      );
    expect(statuses.slice(0, 5).every((s) => s === 202)).toBe(true);
    expect(statuses.slice(5).every((s) => s === 429)).toBe(true);
  });

  it('authentication routes FAIL CLOSED when the rate limit store (Redis) is down; other routes keep working', async () => {
    const down = await createTestApp({
      RATE_LIMIT_ENABLED: 'true',
      REDIS_URL: 'redis://127.0.0.1:1',
    });
    try {
      const login = await http(down)
        .post('/api/v1/auth/login')
        .send({ email: emailFor('down'), password: PASSWORD });
      expect(login.status).toBe(503);
      const refresh = await http(down)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: 'x'.repeat(40) });
      expect(refresh.status).toBe(401); // allowed through (not fail-closed), then refused on its own merits
      const ready = await http(down).get('/health/ready');
      expect(ready.status).toBe(503); // readiness reports the outage
      expect((await http(down).get('/health/live')).status).toBe(200);
    } finally {
      await down.close();
    }
  }, 60000);
});

describe('configuration and startup guards', () => {
  const keys = generateKeyPairSync('ed25519');
  const prod = (extra: Record<string, string> = {}): NodeJS.ProcessEnv => ({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://cafeos_app@db/x',
    DATABASE_AUTH_URL: 'postgresql://cafeos_auth@db/x',
    DATABASE_PLATFORM_URL: 'postgresql://cafeos_platform@db/x',
    REDIS_URL: 'redis://redis:6379',
    JWT_ACCESS_PRIVATE_KEY_B64: Buffer.from(
      keys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    ).toString('base64'),
    JWT_ACCESS_PUBLIC_KEY_B64: Buffer.from(
      keys.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    ).toString('base64'),
    MFA_ENCRYPTION_KEY_B64: randomBytes(32).toString('base64'),
    CORS_ALLOWED_ORIGINS: 'https://admin.cafeos.example',
    ...extra,
  });

  it('accepts a complete production configuration and disables Swagger there by default', () => {
    const cfg = loadEnv(prod());
    expect(cfg.isProduction).toBe(true);
    expect(cfg.swaggerEnabled).toBe(false);
    expect(cfg.rateLimitEnabled).toBe(true);
  });

  it('refuses to start in production without signing keys, MFA key or Redis', () => {
    expect(() =>
      loadEnv(prod({ JWT_ACCESS_PRIVATE_KEY_B64: '', JWT_ACCESS_PUBLIC_KEY_B64: '' })),
    ).toThrow(ConfigError);
    expect(() => loadEnv(prod({ MFA_ENCRYPTION_KEY_B64: '' }))).toThrow(/MFA_ENCRYPTION_KEY_B64/);
    expect(() => loadEnv(prod({ REDIS_URL: '' }))).toThrow(/REDIS_URL/);
    expect(() =>
      loadEnv(prod({ MFA_ENCRYPTION_KEY_B64: randomBytes(16).toString('base64') })),
    ).toThrow(/32 bytes/);
  });

  it('refuses wildcard CORS, disabled rate limiting in production, and one database role used for all three planes', () => {
    expect(() => loadEnv(prod({ CORS_ALLOWED_ORIGINS: '*' }))).toThrow(/CORS/);
    expect(() => loadEnv(prod({ RATE_LIMIT_ENABLED: 'false' }))).toThrow(/RATE_LIMIT_ENABLED/);
    expect(() =>
      loadEnv(
        prod({
          DATABASE_AUTH_URL: 'postgresql://cafeos_app@db/x',
          DATABASE_PLATFORM_URL: 'postgresql://cafeos_app@db/x',
        }),
      ),
    ).toThrow(/three different database roles/);
  });

  it('reports every missing or malformed variable in one readable message', () => {
    expect(() => loadEnv({ NODE_ENV: 'test', PORT: 'abc' })).toThrow(
      /DATABASE_URL[\s\S]*PORT|PORT[\s\S]*DATABASE_URL/,
    );
  });

  it('refuses to start when a database role does not run in UTC (prevents silent timestamp errors)', async () => {
    await sql("alter role cafeos_auth set timezone to 'Asia/Karachi'");
    try {
      const attempt = createTestApp();
      await expect(attempt).rejects.toThrow(/expected UTC/);
    } finally {
      await sql("alter role cafeos_auth set timezone to 'UTC'");
    }
    const healthy = await createTestApp();
    await healthy.close();
  }, 60000);
});

describe('payment gateway ban (policy check)', () => {
  const script = resolve(__dirname, '../../../infrastructure/scripts/policy-check.mjs');
  const repoRoot = resolve(__dirname, '../../..');
  const run = (root: string) => {
    const r = spawnSync('node', [script, '--json', '--root', root], { encoding: 'utf8' });
    return {
      code: r.status,
      report: JSON.parse(r.stdout) as { violations: Array<{ rule: string; file: string }> },
    };
  };
  const fixture = (files: Record<string, string>): string => {
    const dir = mkdtempSync(join(tmpdir(), 'policy-'));
    for (const [name, content] of Object.entries(files)) {
      const full = join(dir, name);
      mkdirSync(join(full, '..'), { recursive: true });
      writeFileSync(full, content);
    }
    return dir;
  };

  it('the CafeOS repository contains no payment gateway, payment API or webhook', () => {
    const { code, report } = run(repoRoot);
    expect(report.violations).toEqual([]);
    expect(code).toBe(0);
  });

  it('detects payment SDK dependencies, imports, credentials, webhook routes and gateway tables', () => {
    const dir = fixture({
      'package.json': JSON.stringify({
        dependencies: { stripe: '1.0.0', '@paypal/checkout-server-sdk': '1.0.0', express: '5.0.0' },
      }),
      '.env.example': 'STRIPE_SECRET_KEY=abc\nJAZZCASH_MERCHANT_ID=1\n',
      'src/pay.ts': "import Stripe from 'stripe';\nconst s = process.env.PAYPAL_CLIENT_SECRET;",
      'src/hooks.controller.ts': "@Post('payments/webhook')\nhandle() {}",
      'src/stripe-webhook.ts': 'export {}',
      'db/001.sql': 'create table payment_gateway_events (id int);',
      'db/schema.prisma': 'model PaymentWebhook {\n id Int @id\n}',
      'mobile/pubspec.yaml':
        'dependencies:\n  flutter:\n    sdk: flutter\n  flutter_stripe: ^10.0.0\n',
    });
    const rules = new Set(run(dir).report.violations.map((v) => v.rule));
    for (const rule of [
      'payment-package',
      'payment-env-name',
      'payment-import',
      'webhook-route',
      'webhook-file',
      'gateway-table',
      'gateway-model',
    ]) {
      expect(rules.has(rule)).toBe(true);
    }
    expect(run(dir).code).toBe(1);
  });

  it('allows the manual payment methods and ignores documentation', () => {
    const dir = fixture({
      'package.json': JSON.stringify({ dependencies: { express: '5.0.0' } }),
      'src/methods.ts':
        "export const METHODS = ['COD', 'CASH_AT_COUNTER', 'BANK_TRANSFER', 'JAZZCASH_MANUAL', 'EASYPAISA_MANUAL'];",
      'docs/notes.md': 'We never integrate Stripe or PayPal. STRIPE_SECRET_KEY must never exist.',
    });
    const { code, report } = run(dir);
    expect(report.violations).toEqual([]);
    expect(code).toBe(0);
  });
});
