import { problemSchema } from '@cafeos/validation';
import type { z } from 'zod';
import { ApiError, CLIENT_ERROR_CODES } from './errors';

export interface HttpOptions {
  /** e.g. "/api/cafeos" in the browser (cookie-based proxy) or "http://localhost:4000/api/v1" on the server. */
  baseUrl: string;
  /** Server side only: the bearer token to send. Browsers rely on the HttpOnly cookie through the proxy. */
  accessToken?: () => string | undefined;
  fetch?: typeof fetch;
  /** Extra headers for every call (for example the CSRF marker the BFF requires). */
  headers?: Record<string, string>;
  /** Milliseconds before a request is aborted. */
  timeoutMs?: number;
}

export interface RequestInitLite<S extends z.ZodType | undefined> {
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  /** Response schema. Omit for 204 No Content. */
  schema?: S;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export type Infer<S> = S extends z.ZodType ? z.infer<S> : void;

export function createHttp(opts: HttpOptions) {
  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const base = opts.baseUrl.replace(/\/+$/, '');

  async function request<S extends z.ZodType | undefined = undefined>(
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    path: string,
    init: RequestInitLite<S> = {},
  ): Promise<Infer<S>> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(init.query ?? {})) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
    const search = qs.toString();
    const target = `${base}${path}${search ? `?${search}` : ''}`;

    const headers: Record<string, string> = {
      accept: 'application/json',
      ...opts.headers,
      ...init.headers,
    };
    const token = opts.accessToken?.();
    if (token) headers.authorization = `Bearer ${token}`;
    if (init.body !== undefined) headers['content-type'] = 'application/json';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20_000);
    init.signal?.addEventListener('abort', () => controller.abort(), { once: true });

    let res: Response;
    try {
      res = await doFetch(target, {
        method,
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        credentials: base.startsWith('http') ? 'omit' : 'same-origin',
        signal: controller.signal,
        cache: 'no-store',
      });
    } catch (e) {
      throw new ApiError({
        status: 0,
        code: CLIENT_ERROR_CODES.NETWORK,
        title: 'Network error',
        detail: e instanceof Error ? e.message : 'Request failed',
      });
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      let json: unknown = null;
      try {
        json = await res.json();
      } catch {
        /* not JSON */
      }
      const parsed = problemSchema.safeParse(json);
      if (parsed.success) throw ApiError.fromProblem(parsed.data, res.headers.get('retry-after'));
      throw new ApiError({
        status: res.status,
        code: CLIENT_ERROR_CODES.BAD_RESPONSE,
        title: `Request failed (${res.status})`,
      });
    }

    if (!init.schema || res.status === 204) return undefined as Infer<S>;
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new ApiError({
        status: res.status,
        code: CLIENT_ERROR_CODES.BAD_RESPONSE,
        title: 'The server sent an unreadable response',
      });
    }
    const out = init.schema.safeParse(json);
    if (!out.success) {
      throw new ApiError({
        status: res.status,
        code: CLIENT_ERROR_CODES.BAD_RESPONSE,
        title: 'The server response did not match the expected shape',
        detail: out.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; '),
      });
    }
    return out.data as Infer<S>;
  }

  return { request };
}

export type Http = ReturnType<typeof createHttp>;
