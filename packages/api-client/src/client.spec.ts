import { ApiError, CLIENT_ERROR_CODES, createCafeClient } from './index';

/**
 * Unit tests for the client's own logic (URL building, auth header, error mapping, response validation).
 * The real API is exercised separately by services/api/test/contract.spec.ts and the browser tests.
 */
type Call = { url: string; init: RequestInit };

function fakeFetch(respond: (call: Call) => Response) {
  const calls: Call[] = [];
  const f = (async (url: string | URL | Request, init?: RequestInit) => {
    const call = { url: String(url), init: init ?? {} };
    calls.push(call);
    return respond(call);
  }) as typeof fetch;
  return { f, calls };
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

describe('createCafeClient', () => {
  it('builds URLs with query strings and skips empty values', async () => {
    const { f, calls } = fakeFetch(() => json(200, { items: [], nextCursor: null }));
    const c = createCafeClient({ baseUrl: 'https://api.example/api/v1/', fetch: f });
    await c.audit.list({ category: 'AUTH', limit: 10, cursor: undefined });
    expect(calls[0]!.url).toBe('https://api.example/api/v1/audit-logs?category=AUTH&limit=10');
  });

  it('sends the bearer token on the server and never in the browser form', async () => {
    const { f, calls } = fakeFetch(() => json(200, { items: [] }));
    await createCafeClient({
      baseUrl: 'http://x/api/v1',
      fetch: f,
      accessToken: () => 'tok',
    }).branches.list();
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe('Bearer tok');
    await createCafeClient({ baseUrl: '/api/cafeos', fetch: f }).branches.list();
    expect((calls[1]!.init.headers as Record<string, string>).authorization).toBeUndefined();
    expect(calls[1]!.init.credentials).toBe('same-origin');
    expect(calls[0]!.init.credentials).toBe('omit');
  });

  it('maps problem+json to ApiError with code, request id and field errors', async () => {
    const { f } = fakeFetch(() =>
      json(400, {
        type: 'urn:cafeos:problem:VALIDATION_FAILED',
        title: 'Request validation failed',
        status: 400,
        code: 'VALIDATION_FAILED',
        requestId: 'req-1',
        errors: [{ path: 'email', message: 'Invalid email' }],
      }),
    );
    const c = createCafeClient({ baseUrl: '/api/cafeos', fetch: f });
    const err = await c.auth.forgotPassword({ email: 'x' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    const e = err as ApiError;
    expect([e.status, e.code, e.requestId]).toEqual([400, 'VALIDATION_FAILED', 'req-1']);
    expect(e.fieldErrors).toEqual([{ path: 'email', message: 'Invalid email' }]);
  });

  it('reads Retry-After on 429', async () => {
    const { f } = fakeFetch(() =>
      json(
        429,
        {
          type: 't',
          title: 'Too many requests',
          status: 429,
          code: 'RATE_LIMITED',
          requestId: 'r',
        },
        { 'retry-after': '42' },
      ),
    );
    const err = (await createCafeClient({ baseUrl: '/x', fetch: f })
      .me.get()
      .catch((e: unknown) => e)) as ApiError;
    expect(err.retryAfterSeconds).toBe(42);
  });

  it('turns a network failure into NETWORK_ERROR', async () => {
    const f = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    const err = (await createCafeClient({ baseUrl: '/x', fetch: f })
      .me.get()
      .catch((e: unknown) => e)) as ApiError;
    expect([err.status, err.code]).toEqual([0, CLIENT_ERROR_CODES.NETWORK]);
  });

  it('rejects a response that does not match the documented shape instead of passing bad data to the UI', async () => {
    const { f } = fakeFetch(() => json(200, { items: [{ id: 1 }] }));
    const err = (await createCafeClient({ baseUrl: '/x', fetch: f })
      .branches.list()
      .catch((e: unknown) => e)) as ApiError;
    expect(err.code).toBe(CLIENT_ERROR_CODES.BAD_RESPONSE);
  });

  it('treats a non-problem error page as a bad response, not a crash', async () => {
    const { f } = fakeFetch(() => new Response('<html>502</html>', { status: 502 }));
    const err = (await createCafeClient({ baseUrl: '/x', fetch: f })
      .me.get()
      .catch((e: unknown) => e)) as ApiError;
    expect([err.status, err.code]).toEqual([502, CLIENT_ERROR_CODES.BAD_RESPONSE]);
  });

  it('204 resolves to undefined', async () => {
    const { f } = fakeFetch(() => new Response(null, { status: 204 }));
    await expect(
      createCafeClient({ baseUrl: '/x', fetch: f }).auth.revokeSession('abc'),
    ).resolves.toBeUndefined();
  });

  it('encodes path parameters', async () => {
    const { f, calls } = fakeFetch(() => new Response(null, { status: 204 }));
    await createCafeClient({ baseUrl: '/x', fetch: f }).branches.remove('a/b?c');
    expect(calls[0]!.url).toBe('/x/branches/a%2Fb%3Fc');
  });
});
