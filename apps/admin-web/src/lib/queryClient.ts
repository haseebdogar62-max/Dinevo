import { QueryClient } from '@tanstack/react-query';
import { toErrorKey } from '@dinevo/backend-client';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retry only network problems; permission or validation errors will not fix themselves.
        retry: (count, error) => count < 2 && toErrorKey(error) === 'network',
        refetchOnWindowFocus: true,
      },
      mutations: { retry: false },
    },
  });
}
