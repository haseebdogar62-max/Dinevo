import { Injectable } from '@nestjs/common';
import { canGrantPermissions } from '@cafeos/business-rules';
import { OWNER_ROLE_CODE } from '@cafeos/shared-types';
import { type ClientMeta, E, type TenantCtx } from '../../common';
import { AppDb } from '../../database';
import { AuditService } from '../audit';

@Injectable()
export class RolesService {
  constructor(
    private readonly appDb: AppDb,
    private readonly audit: AuditService,
  ) {}

  list(ctx: TenantCtx) {
    return this.appDb.withTenant(ctx, async (tx) => {
      const roles = await tx.role.findMany({
        where: { tenantId: ctx.tenantId },
        orderBy: { code: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          isSystem: true,
          rolePermissions: { select: { permission: { select: { code: true } } } },
        },
      });
      return {
        items: roles.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          description: r.description,
          isSystem: r.isSystem,
          permissions: r.rolePermissions.map((p) => p.permission.code).sort(),
        })),
      };
    });
  }

  async permissions(ctx: TenantCtx) {
    return this.appDb.withTenant(ctx, async (tx) => ({
      items: await tx.permission.findMany({
        where: { scope: 'TENANT' },
        orderBy: { code: 'asc' },
        select: { code: true, description: true },
      }),
    }));
  }

  /** Replaces the permission list of a role. Owner is immutable. You can only grant what you hold yourself. */
  setPermissions(ctx: TenantCtx, roleId: string, codes: string[], meta: ClientMeta) {
    return this.appDb.withTenant(ctx, async (tx) => {
      const role = await tx.role.findFirst({
        where: { id: roleId, tenantId: ctx.tenantId },
        select: {
          id: true,
          code: true,
          rolePermissions: { select: { permission: { select: { code: true } } } },
        },
      });
      if (!role) throw E.notFound('Role');
      if (role.code === OWNER_ROLE_CODE) throw E.conflict('The Owner role cannot be changed');
      if (ctx.roleCodes.includes(role.code))
        throw E.forbidden('You cannot change a role that you hold');
      if (!canGrantPermissions(ctx.permissions, codes).ok)
        throw E.forbidden('You cannot grant permissions that you do not have');

      const wanted = [...new Set(codes)];
      const known = await tx.permission.findMany({
        where: { scope: 'TENANT', code: { in: wanted } },
        select: { id: true, code: true },
      });
      if (known.length !== wanted.length) throw E.badRequest('Unknown permission code');

      const before = role.rolePermissions.map((p) => p.permission.code);
      await tx.rolePermission.deleteMany({ where: { roleId } });
      await tx.rolePermission.createMany({
        data: known.map((p) => ({ tenantId: ctx.tenantId, roleId, permissionId: p.id })),
      });
      await this.audit.write(tx, {
        tenantId: ctx.tenantId,
        actorUserId: ctx.userId,
        actorType: 'USER',
        category: 'ROLE',
        action: 'ROLE_PERMISSIONS_CHANGED',
        targetType: 'role',
        targetId: roleId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: {
          role: role.code,
          permissionCodes: wanted,
          added: wanted.filter((c) => !before.includes(c)),
          removed: before.filter((c) => !wanted.includes(c)),
        },
      });
      return { id: roleId, code: role.code, permissions: wanted.sort() };
    });
  }
}
