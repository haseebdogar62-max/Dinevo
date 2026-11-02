import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@cafeos/database';
import { validateSlug } from '@cafeos/business-rules';
import { DEFAULT_ROLES, OWNER_ROLE_CODE } from '@cafeos/shared-types';
import type { z } from 'zod';
import type {
  createTenantSchema,
  listTenantsQuerySchema,
  setTenantStatusSchema,
  updateTenantSchema,
} from '@cafeos/validation';
import { type ClientMeta, E, Mailer, type TenantCtx } from '../../common';
import { APP_CONFIG, type AppConfig } from '../../config';
import { AppDb, PlatformDb } from '../../database';
import { AuditService } from '../audit';
import { IdentityService } from '../auth';

type CreateTenant = z.infer<typeof createTenantSchema>;
type ListTenants = z.infer<typeof listTenantsQuerySchema>;
type SetStatus = z.infer<typeof setTenantStatusSchema>;
type UpdateTenant = z.infer<typeof updateTenantSchema>;

interface CreatedTenant {
  tenant: { id: string; name: string; slug: string; status: string };
  ownerUserId: string;
  inviteToken: string | null;
}

const INVITE_TTL_MS = 7 * 24 * 3_600_000;
const TENANT_SELECT = {
  id: true,
  name: true,
  slug: true,
  status: true,
  suspendedAt: true,
  suspendedReason: true,
  createdAt: true,
} as const;

/** Tenant plane: a restaurant reads and edits only its own profile (RLS + column grants enforce this). */
@Injectable()
export class TenantsService {
  constructor(
    private readonly appDb: AppDb,
    private readonly audit: AuditService,
  ) {}

  async current(ctx: TenantCtx) {
    return this.appDb.withTenant(ctx, async (tx) => {
      const tenant = await tx.tenant.findFirst({
        where: { id: ctx.tenantId },
        select: { id: true, name: true, slug: true, status: true, createdAt: true },
      });
      if (!tenant) throw E.notFound('Restaurant');
      const settings = await tx.tenantSettings.findFirst({
        where: { tenantId: ctx.tenantId },
        select: {
          timezone: true,
          currency: true,
          defaultLocale: true,
          contactEmail: true,
          contactPhone: true,
          address: true,
        },
      });
      return { ...tenant, settings };
    });
  }

  async update(ctx: TenantCtx, input: UpdateTenant, meta: ClientMeta) {
    await this.appDb.withTenant(ctx, async (tx) => {
      if (input.name)
        await tx.tenant.update({ where: { id: ctx.tenantId }, data: { name: input.name } });
      const { name: _name, ...settings } = input;
      if (Object.keys(settings).length > 0) {
        await tx.tenantSettings.update({ where: { tenantId: ctx.tenantId }, data: settings });
      }
      await this.audit.write(tx, {
        tenantId: ctx.tenantId,
        actorUserId: ctx.userId,
        actorType: 'USER',
        category: 'TENANT',
        action: 'TENANT_UPDATED',
        targetType: 'tenant',
        targetId: ctx.tenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { fields: Object.keys(input) },
      });
    });
    return this.current(ctx);
  }
}

/** Platform plane: Super Admin only. Every operation runs through PlatformDb.run (audited in the same transaction). */
@Injectable()
export class PlatformTenantsService {
  constructor(
    private readonly platformDb: PlatformDb,
    private readonly identity: IdentityService,
    private readonly mailer: Mailer,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
  ) {}

  /**
   * Provisions a restaurant: tenant, settings, default branch, the three default roles with their permissions,
   * and the Owner membership. The owner receives an invitation to set a password (and then must enrol MFA).
   */
  async create(
    actor: { userId: string; requestId?: string; ip?: string; userAgent?: string | null },
    input: CreateTenant,
  ) {
    const slug = validateSlug(input.slug);
    if (!slug.ok)
      throw E.badRequest(
        slug.problem === 'reserved'
          ? 'This restaurant address is reserved'
          : 'Invalid restaurant address',
      );

    const result = await this.platformDb.run<CreatedTenant>(
      actor,
      (r) => ({
        action: 'TENANT_CREATED',
        tenantId: r.tenant.id,
        targetType: 'tenant',
        targetId: r.tenant.id,
        metadata: { slug: input.slug, ownerEmail: input.ownerEmail },
      }),
      async (tx) => {
        const taken = await tx.tenant.findFirst({
          where: { slug: input.slug, deletedAt: null },
          select: { id: true },
        });
        if (taken) throw E.conflict('This restaurant address is already taken');

        const tenant = await tx.tenant.create({
          data: { name: input.name, slug: input.slug, status: 'ACTIVE' },
          select: { id: true, name: true, slug: true, status: true },
        });
        await tx.tenantSettings.create({ data: { tenantId: tenant.id } });
        const branch = await tx.branch.create({
          data: { tenantId: tenant.id, name: 'Main Branch', code: 'MAIN', isDefault: true },
          select: { id: true },
        });
        await tx.branchSettings.create({ data: { tenantId: tenant.id, branchId: branch.id } });

        const permissions = await tx.permission.findMany({
          where: { scope: 'TENANT' },
          select: { id: true, code: true },
        });
        const permissionId = new Map(permissions.map((p) => [p.code, p.id]));
        let ownerRoleId = '';
        for (const def of DEFAULT_ROLES) {
          const role = await tx.role.create({
            data: {
              tenantId: tenant.id,
              code: def.code,
              name: def.name,
              description: def.description,
              isSystem: true,
            },
            select: { id: true },
          });
          if (def.code === OWNER_ROLE_CODE) ownerRoleId = role.id;
          await tx.rolePermission.createMany({
            data: def.permissions.flatMap((code) => {
              const id = permissionId.get(code);
              return id ? [{ tenantId: tenant.id, roleId: role.id, permissionId: id }] : [];
            }),
          });
        }

        const owner = await this.identity.ensureUser(tx, {
          email: input.ownerEmail,
          displayName: input.ownerName,
        });
        const membership = await tx.membership.create({
          data: {
            tenantId: tenant.id,
            userId: owner.userId,
            status: owner.status === 'ACTIVE' ? 'ACTIVE' : 'INVITED',
            allBranches: true,
            joinedAt: owner.status === 'ACTIVE' ? new Date() : null,
          },
          select: { id: true },
        });
        await tx.membershipRole.create({
          data: { tenantId: tenant.id, membershipId: membership.id, roleId: ownerRoleId },
        });
        const inviteToken =
          owner.status === 'ACTIVE'
            ? null
            : await this.identity.issueToken(tx, owner.userId, 'INVITE', INVITE_TTL_MS, actor.ip);
        return { tenant, ownerUserId: owner.userId, inviteToken };
      },
    );

    if (result.inviteToken) {
      await this.mailer.send({
        to: input.ownerEmail,
        template: 'invite',
        data: {
          token: result.inviteToken,
          link: `${this.cfg.appWebUrl}/accept-invite?token=${result.inviteToken}`,
          restaurant: input.name,
        },
      });
    }
    return { ...result.tenant, ownerInvited: result.inviteToken !== null };
  }

  async list(q: ListTenants) {
    const where: Prisma.TenantWhereInput = {
      deletedAt: null,
      ...(q.status ? { status: q.status } : {}),
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              { slug: { contains: q.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const items = await this.platformDb.read((tx) =>
      tx.tenant.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: q.limit,
        select: TENANT_SELECT,
      }),
    );
    return { items };
  }

  /** Real counts for the Super Admin dashboard. Nothing here is estimated or sampled. */
  async overview() {
    return this.platformDb.read(async (tx) => {
      // Sequential on purpose: one interactive transaction uses one connection.
      const grouped = await tx.tenant.groupBy({
        by: ['status'],
        where: { deletedAt: null },
        _count: { _all: true },
      });
      const branches = await tx.branch.count({ where: { deletedAt: null } });
      const activeMembers = await tx.membership.count({
        where: { deletedAt: null, status: 'ACTIVE' },
      });
      const since = new Date(Date.now() - 24 * 3_600_000);
      const auditEvents24h = await tx.auditLog.count({ where: { createdAt: { gte: since } } });
      const failedLogins24h = await tx.auditLog.count({
        where: { action: 'LOGIN_FAILED', createdAt: { gte: since } },
      });
      const count = (status: string) => grouped.find((g) => g.status === status)?._count._all ?? 0;
      const byStatus = {
        pending: count('PENDING'),
        active: count('ACTIVE'),
        suspended: count('SUSPENDED'),
        closed: count('CLOSED'),
      };
      return {
        tenants: { total: Object.values(byStatus).reduce((a, b) => a + b, 0), ...byStatus },
        branches,
        activeMembers,
        auditEvents24h,
        failedLogins24h,
        generatedAt: new Date().toISOString(),
      };
    });
  }

  async get(id: string) {
    return this.platformDb.read(async (tx) => {
      const tenant = await tx.tenant.findFirst({
        where: { id, deletedAt: null },
        select: TENANT_SELECT,
      });
      if (!tenant) throw E.notFound('Restaurant');
      // Sequential on purpose: one interactive transaction uses one connection.
      const branches = await tx.branch.count({ where: { tenantId: id, deletedAt: null } });
      const members = await tx.membership.count({ where: { tenantId: id, deletedAt: null } });
      return { ...tenant, branches, members };
    });
  }

  async setStatus(
    actor: { userId: string; requestId?: string; ip?: string; userAgent?: string | null },
    id: string,
    input: SetStatus,
  ) {
    return this.platformDb.run(
      actor,
      {
        action: input.status === 'SUSPENDED' ? 'TENANT_SUSPENDED' : 'TENANT_REACTIVATED',
        tenantId: id,
        targetType: 'tenant',
        targetId: id,
        metadata: { reason: input.reason ?? null },
      },
      async (tx) => {
        const exists = await tx.tenant.findFirst({
          where: { id, deletedAt: null },
          select: { id: true },
        });
        if (!exists) throw E.notFound('Restaurant');
        return tx.tenant.update({
          where: { id },
          data:
            input.status === 'SUSPENDED'
              ? {
                  status: 'SUSPENDED',
                  suspendedAt: new Date(),
                  suspendedReason: input.reason ?? null,
                }
              : { status: 'ACTIVE', suspendedAt: null, suspendedReason: null },
          select: TENANT_SELECT,
        });
      },
    );
  }

  /** Used by the create-super-admin CLI: creates the user, the platform role and a one-time invite token. */
  async createPlatformStaff(
    email: string,
    displayName: string,
    role: 'SUPER_ADMIN' | 'SUPPORT' | 'BILLING',
    actorUserId: string | null,
  ) {
    return this.platformDb.run(
      { userId: actorUserId },
      { action: 'PLATFORM_STAFF_CREATED', targetType: 'user', metadata: { role, email } },
      async (tx) => {
        const user = await this.identity.ensureUser(tx, { email, displayName });
        const existing = await tx.platformStaff.findUnique({
          where: { userId: user.userId },
          select: { userId: true },
        });
        if (existing) throw E.conflict('This user is already platform staff');
        await tx.platformStaff.create({
          data: { userId: user.userId, platformRole: role, createdBy: actorUserId },
        });
        const inviteToken =
          user.status === 'ACTIVE'
            ? null
            : await this.identity.issueToken(tx, user.userId, 'INVITE', INVITE_TTL_MS);
        return { userId: user.userId, inviteToken };
      },
    );
  }
}
