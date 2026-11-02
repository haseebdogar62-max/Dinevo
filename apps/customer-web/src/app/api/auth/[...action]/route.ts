import { createAuthRoute } from '@cafeos/web-core/server';
import { bff } from '@/lib/bff';

export const { GET, POST } = createAuthRoute(bff);
