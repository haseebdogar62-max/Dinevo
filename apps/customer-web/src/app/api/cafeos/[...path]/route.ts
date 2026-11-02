import { createApiProxyRoute } from '@cafeos/web-core/server';
import { bff } from '@/lib/bff';

export const { GET, POST, PUT, PATCH, DELETE } = createApiProxyRoute(bff);
