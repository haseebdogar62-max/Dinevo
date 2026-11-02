import type { PlatformRole } from '@cafeos/shared-types';
import type { Request } from 'express';

export type TokenType = 'access' | 'mfa' | 'enroll';

/** Who is calling. Built from a verified token and the session row, never from client-supplied fields. */
export interface Principal {
  userId: string;
  tokenType: TokenType;
  sessionId: string | null;
  tenantId: string | null;
  mfaVerified: boolean;
  reauthenticatedAt: Date | null;
}

/** Tenant context derived on the server from the session and the database membership. */
export interface TenantCtx {
  tenantId: string;
  userId: string;
  membershipId: string;
  roleCodes: string[];
  permissions: ReadonlySet<string>;
  /** null means all branches */
  branchIds: string[] | null;
}

export interface AuthedRequest extends Request {
  principal?: Principal;
  tenantCtx?: TenantCtx;
  platformRole?: PlatformRole;
}

export interface ClientMeta {
  ip: string;
  userAgent: string | null;
  requestId: string;
}

export function requestIdOf(req: Request): string {
  const id = (req as unknown as { id?: unknown }).id;
  return typeof id === 'string' ? id : '';
}

export function clientMeta(req: Request): ClientMeta {
  const ua = req.headers['user-agent'];
  return {
    ip: req.ip ?? 'unknown',
    userAgent: typeof ua === 'string' ? ua.slice(0, 300) : null,
    requestId: requestIdOf(req),
  };
}
