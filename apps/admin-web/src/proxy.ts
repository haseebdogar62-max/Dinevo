import type { NextRequest } from 'next/server';
import { createPageGuard } from '@cafeos/web-core/server';
import { bff } from '@/lib/bff';

// Sends signed-out visitors to /login and silently refreshes an expired session.
const guard = createPageGuard(bff, {
  publicPaths: ['/login', '/forgot-password', '/reset-password', '/accept-invite'],
});

export function proxy(req: NextRequest) {
  return guard(req);
}

// Next.js needs the matcher as a literal: skip API routes, Next internals and files with an extension.
export const config = { matcher: ['/((?!api/|_next/|.*\\..*).*)'] };
