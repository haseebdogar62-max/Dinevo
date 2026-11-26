import { z } from 'zod';

const configSchema = z.object({
  url: z.url({ protocol: /^https?$/ }),
  anonKey: z.string().min(20),
});

export type BackendConfig = z.infer<typeof configSchema>;

/**
 * Reads the Supabase URL and public (anon) key. Returns null when they are missing or
 * malformed, so the app can show a setup screen instead of failing on every request.
 * The anon key is designed to be public; the service_role key must never be used here.
 */
export function readBackendConfig(env: Record<string, unknown>): BackendConfig | null {
  const parsed = configSchema.safeParse({
    url: typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : undefined,
    anonKey:
      typeof env.VITE_SUPABASE_ANON_KEY === 'string'
        ? env.VITE_SUPABASE_ANON_KEY.trim()
        : undefined,
  });
  if (!parsed.success) return null;
  if (looksLikeServiceRoleKey(parsed.data.anonKey)) {
    throw new Error(
      'VITE_SUPABASE_ANON_KEY contains a service_role key. Never put that key in an app: use the anon (public) key.',
    );
  }
  return parsed.data;
}

function looksLikeServiceRoleKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const payload = key.split('.')[1];
  if (!payload) return false;
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: unknown;
    };
    return json.role === 'service_role';
  } catch {
    return false;
  }
}
