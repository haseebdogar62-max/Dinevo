import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BackendConfig } from './config';
import type { Database } from './database.types';

export type DinevoClient = SupabaseClient<Database>;

export function createDinevoClient(config: BackendConfig): DinevoClient {
  return createClient<Database>(config.url, config.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
}
