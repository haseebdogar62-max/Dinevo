import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PLATFORM_ROLE_PERMISSIONS } from '@cafeos/shared-types';
import {
  AUTHENTICATED,
  type AuthedRequest,
  clientMeta,
  E,
  IS_PUBLIC,
  PERMISSIONS_KEY,
  PLATFORM_KEY,
  STEP_UP_KEY,
  TOKEN_TYPES_KEY,
  type TokenType,
} from '../../common';
import { AuditService } from '../audit';
import { AccessService } from './access.service';
import { SessionService } from './session.service';
import { TokenService } from './token.service';

/**
 * The single global authorization guard. DEFAULT DENY: a route must be @Public(), @Authenticated(),
 * @RequirePermissions(...) or @PlatformOnly(...). Everything is decided on the server from the verified
 * token, the session row and the database membership. Nothing comes from client-supplied tenant fields.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly sessions: SessionService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const authenticated = this.reflector.getAllAndOverride<boolean>(AUTHENTICATED, targets);
    const permissions = this.reflector.getAllAndOverride<string[] | undefined>(
      PERMISSIONS_KEY,
      targets,
    );
    const platformPermissions = this.reflector.getAllAndOverride<string[] | undefined>(
      PLATFORM_KEY,
      targets,
    );
    if (!authenticated && !permissions && !platformPermissions) {
      // A developer forgot to declare how this route is protected. Refuse rather than allow.
      throw E.forbidden('This route has no access policy');
    }

    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    const bearer = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!bearer) throw E.unauthenticated();
    const allowed = this.reflector.getAllAndOverride<TokenType[] | undefined>(
      TOKEN_TYPES_KEY,
      targets,
    ) ?? ['access'];
    const claims = await this.tokens.verify(bearer, allowed);

    if (claims.tt === 'access') {
      const session = await this.sessions.getActive(claims.sid as string);
      // Tokens issued before a tenant switch (or for another user) are refused.
      if (!session || session.userId !== claims.sub || session.tenantId !== claims.tid)
        throw E.invalidToken();
      req.principal = {
        userId: session.userId,
        tokenType: 'access',
        sessionId: session.id,
        tenantId: session.tenantId,
        mfaVerified: session.mfaVerifiedAt !== null,
        reauthenticatedAt: session.reauthenticatedAt,
      };
    } else {
      req.principal = {
        userId: claims.sub,
        tokenType: claims.tt,
        sessionId: null,
        tenantId: null,
        mfaVerified: false,
        reauthenticatedAt: null,
      };
    }
    const principal = req.principal;

    if (permissions) {
      if (!principal.tenantId) throw E.tenantContextRequired();
      const ctx = await this.access.loadTenantContext(principal.userId, principal.tenantId);
      const missing = permissions.filter((p) => !ctx.permissions.has(p));
      if (missing.length > 0) {
        await this.deny(req, 'tenant', principal.userId, principal.tenantId, permissions);
        throw E.forbidden();
      }
      req.tenantCtx = ctx;
    }

    if (platformPermissions) {
      const role = await this.access.platformRole(principal.userId);
      const granted: readonly string[] = role ? PLATFORM_ROLE_PERMISSIONS[role] : [];
      if (!role || platformPermissions.some((p) => !granted.includes(p))) {
        await this.deny(req, 'platform', principal.userId, null, platformPermissions);
        throw E.forbidden();
      }
      if (!principal.mfaVerified) throw E.mfaEnrollmentRequired();
      req.platformRole = role;
    }

    const stepUp = this.reflector.getAllAndOverride<number | undefined>(STEP_UP_KEY, targets);
    if (stepUp !== undefined) {
      const at = principal.reauthenticatedAt;
      if (!at || Date.now() - at.getTime() > stepUp * 1000) throw E.stepUpRequired();
    }
    return true;
  }

  private async deny(
    req: AuthedRequest,
    plane: string,
    userId: string,
    tenantId: string | null,
    required: string[],
  ): Promise<void> {
    const meta = clientMeta(req);
    await this.audit.writeAuth({
      tenantId,
      actorUserId: userId,
      actorType: 'USER',
      category: 'SECURITY',
      action: 'ACCESS_DENIED',
      outcome: 'DENIED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
      metadata: { plane, route: `${req.method} ${req.path}`, requiredPermissions: required },
    });
  }
}
