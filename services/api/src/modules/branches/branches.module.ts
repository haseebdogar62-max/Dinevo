import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { createBranchSchema, updateBranchSchema } from '@cafeos/validation';
import {
  Client,
  type ClientMeta,
  CurrentTenant,
  E,
  RequirePermissions,
  RequireStepUp,
  type TenantCtx,
} from '../../common';
import { AppDb } from '../../database';
import { AuditModule, AuditService } from '../audit';

class CreateBranchDto extends createZodDto(createBranchSchema) {}
class UpdateBranchDto extends createZodDto(updateBranchSchema) {}

const BRANCH_SELECT = {
  id: true,
  name: true,
  code: true,
  address: true,
  phone: true,
  status: true,
  isDefault: true,
  createdAt: true,
} as const;

@Injectable()
export class BranchesService {
  constructor(
    private readonly appDb: AppDb,
    private readonly audit: AuditService,
  ) {}

  /** Staff limited to some branches only ever see and touch those branches. */
  private inScope(ctx: TenantCtx, branchId: string): boolean {
    return ctx.branchIds === null || ctx.branchIds.includes(branchId);
  }

  list(ctx: TenantCtx) {
    return this.appDb.withTenant(ctx, async (tx) => ({
      items: await tx.branch.findMany({
        where: {
          tenantId: ctx.tenantId,
          deletedAt: null,
          ...(ctx.branchIds ? { id: { in: ctx.branchIds } } : {}),
        },
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        select: BRANCH_SELECT,
      }),
    }));
  }

  get(ctx: TenantCtx, id: string) {
    return this.appDb.withTenant(ctx, async (tx) => {
      const branch = this.inScope(ctx, id)
        ? await tx.branch.findFirst({
            where: { id, tenantId: ctx.tenantId, deletedAt: null },
            select: BRANCH_SELECT,
          })
        : null;
      if (!branch) throw E.notFound('Branch');
      return branch;
    });
  }

  create(
    ctx: TenantCtx,
    input: { name: string; code: string; address?: string; phone?: string },
    meta: ClientMeta,
  ) {
    if (ctx.branchIds !== null) throw E.forbidden('Branch-restricted staff cannot create branches');
    return this.appDb.withTenant(ctx, async (tx) => {
      const clash = await tx.branch.findFirst({
        where: { tenantId: ctx.tenantId, code: input.code, deletedAt: null },
        select: { id: true },
      });
      if (clash) throw E.conflict('A branch with this code already exists');
      const branch = await tx.branch.create({
        data: { tenantId: ctx.tenantId, ...input },
        select: BRANCH_SELECT,
      });
      await tx.branchSettings.create({ data: { tenantId: ctx.tenantId, branchId: branch.id } });
      await this.audit.write(tx, {
        tenantId: ctx.tenantId,
        actorUserId: ctx.userId,
        actorType: 'USER',
        category: 'BRANCH',
        action: 'BRANCH_CREATED',
        targetType: 'branch',
        targetId: branch.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { code: input.code },
      });
      return branch;
    });
  }

  update(
    ctx: TenantCtx,
    id: string,
    input: { name?: string; address?: string; phone?: string; status?: 'ACTIVE' | 'INACTIVE' },
    meta: ClientMeta,
  ) {
    return this.appDb.withTenant(ctx, async (tx) => {
      const existing = this.inScope(ctx, id)
        ? await tx.branch.findFirst({
            where: { id, tenantId: ctx.tenantId, deletedAt: null },
            select: { id: true, isDefault: true },
          })
        : null;
      if (!existing) throw E.notFound('Branch');
      if (existing.isDefault && input.status === 'INACTIVE')
        throw E.conflict('The default branch cannot be deactivated');
      const branch = await tx.branch.update({ where: { id }, data: input, select: BRANCH_SELECT });
      await this.audit.write(tx, {
        tenantId: ctx.tenantId,
        actorUserId: ctx.userId,
        actorType: 'USER',
        category: 'BRANCH',
        action: 'BRANCH_UPDATED',
        targetType: 'branch',
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
        metadata: { fields: Object.keys(input) },
      });
      return branch;
    });
  }

  /** Soft delete: the row stays for history. */
  remove(ctx: TenantCtx, id: string, meta: ClientMeta) {
    return this.appDb.withTenant(ctx, async (tx) => {
      const existing = this.inScope(ctx, id)
        ? await tx.branch.findFirst({
            where: { id, tenantId: ctx.tenantId, deletedAt: null },
            select: { id: true, isDefault: true },
          })
        : null;
      if (!existing) throw E.notFound('Branch');
      if (existing.isDefault) throw E.conflict('The default branch cannot be deleted');
      await tx.branch.update({
        where: { id },
        data: { deletedAt: new Date(), status: 'INACTIVE' },
      });
      await this.audit.write(tx, {
        tenantId: ctx.tenantId,
        actorUserId: ctx.userId,
        actorType: 'USER',
        category: 'BRANCH',
        action: 'BRANCH_DELETED',
        targetType: 'branch',
        targetId: id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
      });
    });
  }
}

@ApiTags('branches')
@ApiBearerAuth()
@Controller('branches')
export class BranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Get()
  @RequirePermissions('branches:read')
  list(@CurrentTenant() ctx: TenantCtx) {
    return this.branches.list(ctx);
  }

  @Get(':id')
  @RequirePermissions('branches:read')
  get(@CurrentTenant() ctx: TenantCtx, @Param('id', ParseUUIDPipe) id: string) {
    return this.branches.get(ctx, id);
  }

  @Post()
  @RequirePermissions('branches:manage')
  create(
    @CurrentTenant() ctx: TenantCtx,
    @Body() dto: CreateBranchDto,
    @Client() meta: ClientMeta,
  ) {
    return this.branches.create(ctx, dto, meta);
  }

  @Patch(':id')
  @RequirePermissions('branches:manage')
  update(
    @CurrentTenant() ctx: TenantCtx,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBranchDto,
    @Client() meta: ClientMeta,
  ) {
    return this.branches.update(ctx, id, dto, meta);
  }

  @Delete(':id')
  @RequirePermissions('branches:manage')
  @RequireStepUp()
  @HttpCode(204)
  async remove(
    @CurrentTenant() ctx: TenantCtx,
    @Param('id', ParseUUIDPipe) id: string,
    @Client() meta: ClientMeta,
  ): Promise<void> {
    await this.branches.remove(ctx, id, meta);
  }
}

@Module({
  imports: [AuditModule],
  controllers: [BranchesController],
  providers: [BranchesService],
  exports: [BranchesService],
})
export class BranchesModule {}
