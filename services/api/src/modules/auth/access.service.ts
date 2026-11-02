import { Injectable } from '@nestjs/common';
import { isMfaMandatory } from '@cafeos/business-rules';
import { PLATFORM_ROLES, type PlatformRole } from '@cafeos/shared-types';
import { E, type TenantCtx } from '../../common';
import { AuthDb } from '../../database';

export interface MembershipSummary {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  membershipId: string;
  roleCodes: string[];
}

/** Reads memberships, roles and permissions on the identity plane to build the server-side tenant context. */
@Injectable()
export class AccessService {
  constructor(private readonly db: AuthDb) {}

  /**
   * Tenant identity is NEVER taken from the request. It comes from the verified session plus this lookup:
   * the user must hold an ACTIVE membership in an ACTIVE restaurant.
   */
  async loadTenantContext(userId: string, tenantId: string): Promise<TenantCtx> {
    const m = await this.db.client.membership.findFirst({
      where: { tenantId, userId, status: 'ACTIVE', deletedAt: null },
      select: {
        id: true,
        allBranches: true,
        tenant: { select: { status: true, deletedAt: true } },
        membershipRoles: {
          select: {
            role: {
              select: {
                code: true,
                rolePermissions: { select: { permission: { select: { code: true } } } },
              },
            },
          },
        },
        membershipBranches: { select: { branchId: true } },
      },
    });
    if (!m) throw E.forbidden();
    if (m.tenant.status !== 'ACTIVE' || m.tenant.deletedAt) throw E.tenantSuspended();
    const permissions = new Set<string>();
    const roleCodes: string[] = [];
    for (const mr of m.membershipRoles) {
      roleCodes.push(mr.role.code);
      for (const rp of mr.role.rolePermissions) permissions.add(rp.permission.code);
    }
    return {
      tenantId,
      userId,
      membershipId: m.id,
      roleCodes,
      permissions,
      branchIds: m.allBranches ? null : m.membershipBranches.map((b) => b.branchId),
    };
  }

  async platformRole(userId: string): Promise<PlatformRole | null> {
    const staff = await this.db.client.platformStaff.findUnique({
      where: { userId },
      select: { platformRole: true },
    });
    const role = staff?.platformRole;
    return PLATFORM_ROLES.find((r) => r === role) ?? null;
  }

  /** Active memberships in active restaurants. */
  async listMemberships(userId: string): Promise<MembershipSummary[]> {
    const rows = await this.db.client.membership.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        deletedAt: null,
        tenant: { status: 'ACTIVE', deletedAt: null },
      },
      select: {
        id: true,
        tenant: { select: { id: true, name: true, slug: true } },
        membershipRoles: { select: { role: { select: { code: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      tenantId: r.tenant.id,
      tenantName: r.tenant.name,
      tenantSlug: r.tenant.slug,
      membershipId: r.id,
      roleCodes: r.membershipRoles.map((mr) => mr.role.code),
    }));
  }

  /** MFA is mandatory for platform staff and for restaurant Owners (any active restaurant). */
  async isMfaMandatory(userId: string): Promise<boolean> {
    const [platformRole, memberships] = await Promise.all([
      this.platformRole(userId),
      this.listMemberships(userId),
    ]);
    return isMfaMandatory({ platformRole, roleCodes: memberships.flatMap((m) => m.roleCodes) });
  }
}
