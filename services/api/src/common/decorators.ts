import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PermissionCode } from '@cafeos/shared-types';
import { type AuthedRequest, clientMeta, type TokenType } from './request';

/**
 * Every route must declare exactly how it is protected. A route with none of these decorators is
 * REFUSED by the global AccessGuard (fail closed), and a test enumerates all routes to enforce it.
 */
export const IS_PUBLIC = 'access:public';
export const AUTHENTICATED = 'access:authenticated';
export const PERMISSIONS_KEY = 'access:permissions';
export const PLATFORM_KEY = 'access:platform';
export const STEP_UP_KEY = 'access:step-up';
export const TOKEN_TYPES_KEY = 'access:token-types';
export const RATE_LIMIT_KEY = 'access:rate-limit';

/** No authentication. Use only for login, register, health and similar. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Any signed-in user, no tenant needed. */
export const Authenticated = () => SetMetadata(AUTHENTICATED, true);
/** Tenant plane: requires a tenant context and ALL listed permissions. */
export const RequirePermissions = (...permissions: PermissionCode[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
/** Platform plane: requires platform staff with an MFA-verified session and ALL listed platform permissions. */
export const PlatformOnly = (...permissions: PermissionCode[]) =>
  SetMetadata(PLATFORM_KEY, permissions);
/** The session must have re-authenticated within the last N seconds (default 5 minutes). */
export const RequireStepUp = (maxAgeSeconds = 300) => SetMetadata(STEP_UP_KEY, maxAgeSeconds);
/** Which token types the route accepts. Default is ["access"]. */
export const AllowTokenTypes = (...types: TokenType[]) => SetMetadata(TOKEN_TYPES_KEY, types);

export interface RateLimitRule {
  by: 'ip' | 'email';
  limit: number;
  windowSec: number;
}
export interface RateLimitOptions {
  name: string;
  rules: RateLimitRule[];
  /** If Redis is unavailable, reject instead of allowing (use for authentication routes). */
  failClosed?: boolean;
}
export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);

export const CurrentPrincipal = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AuthedRequest>().principal;
});
export const CurrentTenant = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AuthedRequest>().tenantCtx;
});
export const Client = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return clientMeta(ctx.switchToHttp().getRequest<AuthedRequest>());
});
