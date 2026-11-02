import { Inject, Injectable } from '@nestjs/common';
import { canGrantPermissions } from '@cafeos/business-rules';
import { OWNER_ROLE_CODE } from '@cafeos/shared-types';
import type { z } from 'zod';
import type { createStaffSchema, updateStaffSchema } from '@cafeos/validation';
import { type ClientMeta, E, Mailer, type TenantCtx } from '../../common';
import { APP_CONFIG, type AppConfig } from '../../config';
import { AppDb, AuthDb, type Tx, USER_DIRECTORY_SELECT } from '../../database';
import { AuditService } from '../audit';
import { IdentityService } from '../auth';

type CreateStaff = z.infer<typeof createStaffSchema>;
type UpdateStaff = z.infer<typeof updateStaffSchema>;

const INVITE_TTL_MS = 7 * 24 * 3_600_000;

const MEMBER_SELECT = {
  id: true,
  userId: true,
  status: true,
  allBranches: true,
  joinedAt: true,
  createdAt: true,
  user: { select: USER_DIRECTORY_SELECT },
  membershipRoles: { select: { role: { select: { code: true, name: true } } } },
  membershipBranches: { select: { branchId: true } },
} as const;

type MemberRow = Awaited<ReturnType<Tx['membership']['findFirstOrThrow']>> & {
  user: { id: string; email: string; displayName: string; status: string; mfaEnabled: boolean };
  membershipRoles: Array<{ role: { code: string; name: string } }>;
  membershipBranches: Array<{ branchId: string }>;
};

function present(m: MemberRow) {
  return {
    id: m.id,
    status: m.status,
    allBranches: m.allBranches,
    branchIds: m.membershipBranches.map((b) => b.branchId),
    roles: m.membershipRoles.map((r) => r.role.code),
    joinedAt: m.joinedAt,
    createdAt: m.createdAt,
    user: m.user,
  };
}

/** Staff memberships of one restaurant. Tenant plane only (RLS), identity creation goes through the identity plane. */
@Injectable()
export class MembershipsService {
  constructor(
    private readonly appDb: AppDb,
    private readonly authDb: AuthDb,
    private readonly identity: IdentityService,
    private readonly audit: AuditService,
    private readonly mailer: Mailer,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
  ) {}

  list(ctx: TenantCtx) {
    return this.appDb.withTenant(ctx, async (tx) => {
      const rows = await tx.membership.findMany({
        where: { tenantId: ctx.tenantId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: MEMBER_SELECT,
      });
      return { items: rows.map((r) => present(r as unknown as MemberRow)) };
    });
  }

  /** Permissions held through a set of role codes of this tenant. Throws 400 if a role does not exist. */
  private async rolePermissions(
    tx: Tx,
    ctx: TenantCtx,
    codes: string[],
  ): Promise<{ ids: string[]; permissions: Set<string> }> {
    const roles = await tx.role.findMany({
      where: { tenantId: ctx.tenantId, code: { in: codes } },
      select: {
        id: true,
        code: true,
        rolePermissions: { select: { permission: { select: { code: true } } } },
      },
    });
    if (roles.length !== new Set(codes).size) throw E.badRequest('One or more roles do not exist');
    const permissions = new Set<string>();
    for (const r of roles) for (const rp of r.rolePermissions) permissions.add(rp.permission.code);
    return { ids: roles.map((r) => r.id), permissions };
  }

  private assertBranches(ctx: TenantCtx, allBranches: boolean, branchIds: string[]): void {
    if (ctx.branchIds !== null) {
      // A branch-restricted manager can only hand out access to branches they hold themselves.
      if (allBranches || branchIds.some((b) => !ctx.branchIds?.includes(b)))
        throw E.forbidden('You can only assign your own branches');
    }
  }

  private async assertBranchesExist(tx: Tx, ctx: TenantCtx, branchIds: string[]): Promise<void> {
    if (branchIds.length === 0) return;
    const found = await tx.branch.count({
      where: { tenantId: ctx.tenantId, id: { in: branchIds }, deletedAt: null },
    });
    if (found !== new Set(branchIds).size) throw E.badRequest('One or more branches do not exist');
  }

  async create(ctx: TenantCtx, input: CreateStaff, meta: ClientMeta) {
    this.assertBranches(ctx, input.allBranches, input.branchIds);
    const identity = await this.identity.ensureUser(this.authDb.client, {
      email: input.email,
      displayName: input.displayName,
    });
    const status = identity.status === 'ACTIVE' ? 'ACTIVE' : 'INVITED';

    const member = await this.appDb.withTenant(ctx, async (tx) => {
      const { ids, permissions } = await this.rolePermissions(tx, ctx, input.roleCodes);
      const grant = canGrantPermissions(ctx.permissions, permissions);
      if (!grant.ok) throw E.forbidden('You cannot grant permissions that you do not have');
      await this.assertBranchesExist(tx, ctx, input.branchIds);
      const duplicate = await tx.membership.findFirst({
        where: { tenantId: ctx.tenantId, userId: identity.userId, deletedAt: null },
        select: { id: true },
      });
      if (duplicate) throw E.conflict('This person is already a member of the restaurant');

      const created = await tx.membership.create({
        data: {
          tenantId: ctx.tenantId,
          userId: identity.userId,
          status,
          allBranches: input.allBranches,
          invitedBy: ctx.userId,
          joinedAt: status === 'ACTIVE' ? new Date() : null,
        },
        select: { id: true },
      });
      await tx.membershipRole.createMany({
        data: ids.map((roleId) => ({ tenantId: ctx.tenantId, membershipId: created.id, roleId })),
      });
      if (!input.allBranches) {
        await tx.membershipBranch.createMany({
          data: input.branchIds.map((branchId) => ({
            tenantId: ctx.tenantId,
            membershipId: created.id,
            branchId,
          })),
        });
      }
      await this.audit.write(tx, {
        tenantId: ctx.tenantId,
        actorUserId: ctx.userId,
        actorType: 'USER',
        category: 'STAFF',
        action: 'STAFF_ADDED',
        targetType: 'membership',
        targetId: created.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { roleCodes: input.roleCodes, allBranches: input.allBranches },
      });
      const row = await tx.membership.findFirstOrThrow({
        where: { id: created.id },
        select: MEMBER_SELECT,
      });
      return present(row as unknown as MemberRow);
    });

    if (status === 'INVITED') {
      const token = await this.identity.issueToken(
        this.authDb.client,
        identity.userId,
        'INVITE',
        INVITE_TTL_MS,
        meta.ip,
      );
      await this.mailer.send({
        to: input.email,
        template: 'invite',
        data: { token, link: `${this.cfg.appWebUrl}/accept-invite?token=${token}` },
      });
    }
    return member;
  }

  async update(ctx: TenantCtx, membershipId: string, input: UpdateStaff, meta: ClientMeta) {
    return this.appDb.withTenant(ctx, async (tx) => {
      const target = await this.loadTarget(tx, ctx, membershipId);
      this.assertCanManage(ctx, target);
      const targetIsOwner = target.roleCodes.includes(OWNER_ROLE_CODE);

      const newRoleCodes = input.roleCodes;
      let newRoleIds: string[] | undefined;
      if (newRoleCodes) {
        const { ids, permissions } = await this.rolePermissions(tx, ctx, newRoleCodes);
        if (!canGrantPermissions(ctx.permissions, permissions).ok)
          throw E.forbidden('You cannot grant permissions that you do not have');
        newRoleIds = ids;
      }
      const losesOwner =
        targetIsOwner &&
        ((newRoleCodes && !newRoleCodes.includes(OWNER_ROLE_CODE)) || input.status === 'SUSPENDED');
      if (losesOwner) await this.assertAnotherOwner(tx, ctx, membershipId);

      if (input.allBranches !== undefined || input.branchIds) {
        const allBranches = input.allBranches ?? target.allBranches;
        const branchIds = input.branchIds ?? target.branchIds;
        if (!allBranches && branchIds.length === 0)
          throw E.badRequest('Choose at least one branch or allow all branches');
        this.assertBranches(ctx, allBranches, branchIds);
        await this.assertBranchesExist(tx, ctx, branchIds);
        await tx.membershipBranch.deleteMany({ where: { membershipId } });
        if (!allBranches)
          await tx.membershipBranch.createMany({
            data: branchIds.map((branchId) => ({ tenantId: ctx.tenantId, membershipId, branchId })),
          });
        await tx.membership.update({ where: { id: membershipId }, data: { allBranches } });
      }
      if (input.status)
        await tx.membership.update({ where: { id: membershipId }, data: { status: input.status } });
      if (newRoleIds) {
        await tx.membershipRole.deleteMany({ where: { membershipId } });
        await tx.membershipRole.createMany({
          data: newRoleIds.map((roleId) => ({ tenantId: ctx.tenantId, membershipId, roleId })),
        });
      }
      await this.audit.write(tx, {
        tenantId: ctx.tenantId,
        actorUserId: ctx.userId,
        actorType: 'USER',
        category: 'STAFF',
        action: newRoleCodes ? 'STAFF_ROLES_CHANGED' : 'STAFF_UPDATED',
        targetType: 'membership',
        targetId: membershipId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: {
          from: target.roleCodes,
          to: newRoleCodes ?? target.roleCodes,
          status: input.status ?? target.status,
        },
      });
      const row = await tx.membership.findFirstOrThrow({
        where: { id: membershipId },
        select: MEMBER_SELECT,
      });
      return present(row as unknown as MemberRow);
    });
  }

  /** Soft removal (status REMOVED + deletedAt). Access ends immediately because every request re-checks the membership. */
  async remove(ctx: TenantCtx, membershipId: string, meta: ClientMeta): Promise<void> {
    await this.appDb.withTenant(ctx, async (tx) => {
      const target = await this.loadTarget(tx, ctx, membershipId);
      this.assertCanManage(ctx, target);
      if (target.roleCodes.includes(OWNER_ROLE_CODE))
        await this.assertAnotherOwner(tx, ctx, membershipId);
      await tx.membership.update({
        where: { id: membershipId },
        data: { status: 'REMOVED', deletedAt: new Date() },
      });
      await this.audit.write(tx, {
        tenantId: ctx.tenantId,
        actorUserId: ctx.userId,
        actorType: 'USER',
        category: 'STAFF',
        action: 'STAFF_REMOVED',
        targetType: 'membership',
        targetId: membershipId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { roleCodes: target.roleCodes },
      });
    });
  }

  private async loadTarget(tx: Tx, ctx: TenantCtx, membershipId: string) {
    const m = await tx.membership.findFirst({
      where: { id: membershipId, tenantId: ctx.tenantId, deletedAt: null },
      select: {
        id: true,
        userId: true,
        status: true,
        allBranches: true,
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
    if (!m) throw E.notFound('Staff member');
    const permissions = new Set<string>();
    for (const mr of m.membershipRoles)
      for (const rp of mr.role.rolePermissions) permissions.add(rp.permission.code);
    return {
      id: m.id,
      userId: m.userId,
      status: m.status,
      allBranches: m.allBranches,
      branchIds: m.membershipBranches.map((b) => b.branchId),
      roleCodes: m.membershipRoles.map((mr) => mr.role.code),
      permissions,
    };
  }

  private assertCanManage(
    ctx: TenantCtx,
    target: { userId: string; permissions: Set<string> },
  ): void {
    if (target.userId === ctx.userId) throw E.forbidden('You cannot change your own membership');
    // Nobody can change a person who holds more power than they do (for example a Manager cannot touch an Owner).
    if (!canGrantPermissions(ctx.permissions, target.permissions).ok)
      throw E.forbidden('You cannot manage a member with more permissions than you');
  }

  private async assertAnotherOwner(tx: Tx, ctx: TenantCtx, membershipId: string): Promise<void> {
    const others = await tx.membership.count({
      where: {
        tenantId: ctx.tenantId,
        id: { not: membershipId },
        status: 'ACTIVE',
        deletedAt: null,
        membershipRoles: { some: { role: { code: OWNER_ROLE_CODE } } },
      },
    });
    if (others === 0) throw E.conflict('A restaurant must keep at least one active Owner');
  }
}
