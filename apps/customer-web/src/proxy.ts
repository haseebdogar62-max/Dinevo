import type { NextRequest } from 'next/server';
import { createPageGuard } from '@cafeos/web-core/server';
import { bff } from '@/lib/bff';

// The customer site is public. Only the account area needs a session.
const guard = createPageGuard(bff, {
  protectedOnly: ['/account'],
  guestOnly: ['/login', '/register'],
});

export function proxy(req: NextRequest) {
  return guard(req);
}

// Next.js needs the matcher as a literal: skip API routes, Next internals and files with an extension.
export const config = { matcher: ['/((?!api/|_next/|.*\\..*).*)'] };
