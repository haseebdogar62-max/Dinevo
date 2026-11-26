import { createContext, useContext, type ReactNode } from 'react';
import { createDinevoClient, readBackendConfig, type DinevoClient } from '@dinevo/backend-client';

const BackendContext = createContext<DinevoClient | null>(null);

let defaultClient: DinevoClient | null | undefined;

/** The client built from VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY, or null if not configured. */
export function getDefaultClient(): DinevoClient | null {
  if (defaultClient === undefined) {
    const config = readBackendConfig(import.meta.env);
    defaultClient = config ? createDinevoClient(config) : null;
  }
  return defaultClient;
}

export function BackendProvider({
  client,
  children,
}: {
  client: DinevoClient;
  children: ReactNode;
}) {
  return <BackendContext.Provider value={client}>{children}</BackendContext.Provider>;
}

export function useBackend(): DinevoClient {
  const client = useContext(BackendContext);
  if (!client) throw new Error('useBackend must be used inside <BackendProvider>');
  return client;
}
