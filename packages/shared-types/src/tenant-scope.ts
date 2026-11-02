/**
 * Tenant-scoped names for files, cache keys and realtime rooms. Every one of them is built from a verified
 * tenant UUID, so a key or room can never be shared between two restaurants.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEGMENT_RE = /^[A-Za-z0-9_.-]{1,128}$/;

export function assertUuid(value: string, label = 'id'): string {
  if (!UUID_RE.test(value)) throw new Error(`Invalid ${label}`);
  return value.toLowerCase();
}

function assertSegment(value: string, label: string): string {
  if (!SEGMENT_RE.test(value) || value === '.' || value === '..' || value.includes('..')) {
    throw new Error(`Invalid ${label}`);
  }
  return value;
}

/** Redis / cache key: t:{tenant}:part1:part2 */
export function tenantCacheKey(tenantId: string, ...parts: string[]): string {
  if (parts.length === 0) throw new Error('A cache key needs at least one part');
  return [
    't',
    assertUuid(tenantId, 'tenant id'),
    ...parts.map((p) => assertSegment(p, 'cache key part')),
  ].join(':');
}

/** Object storage key: t/{tenant}/{kind}/{file} */
export function tenantStorageKey(tenantId: string, kind: string, fileName: string): string {
  return [
    't',
    assertUuid(tenantId, 'tenant id'),
    assertSegment(kind, 'storage kind'),
    assertSegment(fileName, 'file name'),
  ].join('/');
}

/** Socket.IO room: t:{tenant}:{channel}[:{scope}] */
export function tenantRoom(tenantId: string, channel: string, scope?: string): string {
  const base = ['t', assertUuid(tenantId, 'tenant id'), assertSegment(channel, 'room channel')];
  if (scope !== undefined) base.push(assertSegment(scope, 'room scope'));
  return base.join(':');
}

/** Extracts the tenant id from a key or room created by the helpers above. Returns null if it is not tenant-scoped. */
export function tenantOfKey(key: string): string | null {
  const m = key.match(/^t[:/]([0-9a-f-]{36})[:/]/i);
  const id = m?.[1];
  return id && UUID_RE.test(id) ? id.toLowerCase() : null;
}
