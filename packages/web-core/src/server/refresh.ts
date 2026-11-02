import { ApiError, createCafeClient } from '@cafeos/api-client';
import type { AuthenticatedResponse } from '@cafeos/validation';
import type { BffConfig } from './config';

/**
 * Refresh tokens are single-use with reuse detection: using one twice revokes the whole session family.
 * Browsers fire several requests at once, so the BFF must refresh exactly once per token and let every
 * concurrent request share the result. Results are also remembered for 30 s, because a request that
 * left the browser just before the new cookies arrived still carries the old token.
 *
 * This is in-memory, so it is correct for a single server process. Running several BFF instances needs
 * sticky routing or a shared store (documented in docs/DEPLOYMENT_GUIDE.md).
 */
interface Entry {
  promise: Promise<AuthenticatedResponse>;
  settledAt: number | null;
}
const KEY = Symbol.for('cafeos.bff.refresh');
const store = ((globalThis as Record<symbol, unknown>)[KEY] ??= new Map<string, Entry>()) as Map<
  string,
  Entry
>;
const REMEMBER_MS = 30_000;

function sweep(now: number): void {
  for (const [k, e] of store)
    if (e.settledAt !== null && now - e.settledAt > REMEMBER_MS) store.delete(k);
}

export function refreshOnce(
  cfg: BffConfig,
  refreshToken: string,
  headers: Record<string, string>,
): Promise<AuthenticatedResponse> {
  const now = Date.now();
  sweep(now);
  const hit = store.get(refreshToken);
  if (hit) return hit.promise;
  const client = createCafeClient({ baseUrl: cfg.apiBaseUrl, headers });
  const promise = client.auth.refresh(refreshToken);
  const entry: Entry = { promise, settledAt: null };
  store.set(refreshToken, entry);
  const done = () => {
    entry.settledAt = Date.now();
  };
  promise.then(done, (e: unknown) => {
    // A rejected refresh token must not be retried; keep the failure for the same window.
    done();
    if (!(e instanceof ApiError) || e.status !== 0) return;
    store.delete(refreshToken); // network failure: allow a retry
  });
  return promise;
}
