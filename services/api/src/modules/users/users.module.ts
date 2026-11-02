import { Body, Controller, Get, Injectable, Module, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { updateMeSchema } from '@cafeos/validation';
import {
  Authenticated,
  Client,
  type ClientMeta,
  CurrentPrincipal,
  E,
  type Principal,
} from '../../common';
import { AuthDb } from '../../database';
import { AccessService, AuthModule } from '../auth';
import { AuditModule, AuditService } from '../audit';

class UpdateMeDto extends createZodDto(updateMeSchema) {}

@Injectable()
export class UsersService {
  constructor(
    private readonly db: AuthDb,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  async me(p: Principal) {
    const user = await this.db.client.user.findFirst({
      where: { id: p.userId, deletedAt: null },
      select: {
        id: true,
        email: true,
        displayName: true,
        locale: true,
        phone: true,
        mfaEnabled: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    });
    if (!user) throw E.unauthenticated();
    const [platformRole, memberships] = await Promise.all([
      this.access.platformRole(p.userId),
      this.access.listMemberships(p.userId),
    ]);
    // What the signed-in person may do in the active restaurant, so the UI can hide controls that the
    // API would refuse. The API still enforces every permission; this list is only for presentation.
    const tenantCtx = p.tenantId
      ? await this.access.loadTenantContext(p.userId, p.tenantId).catch(() => null)
      : null;
    return {
      user,
      platformRole,
      memberships,
      permissions: tenantCtx ? [...tenantCtx.permissions].sort() : [],
      session: { id: p.sessionId, activeTenantId: p.tenantId, mfaVerified: p.mfaVerified },
    };
  }

  async update(
    p: Principal,
    input: { displayName?: string; locale?: 'en' | 'ur' },
    meta: ClientMeta,
  ) {
    await this.db.client.user.update({ where: { id: p.userId }, data: input });
    await this.audit.writeAuth({
      tenantId: p.tenantId,
      actorUserId: p.userId,
      actorType: 'USER',
      category: 'DATA',
      action: 'PROFILE_UPDATED',
      targetType: 'user',
      targetId: p.userId,
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
      metadata: { fields: Object.keys(input) },
    });
    return this.me(p);
  }
}

@ApiTags('users')
@ApiBearerAuth()
@Controller('me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Authenticated()
  me(@CurrentPrincipal() p: Principal) {
    return this.users.me(p);
  }

  @Patch()
  @Authenticated()
  update(@CurrentPrincipal() p: Principal, @Body() dto: UpdateMeDto, @Client() meta: ClientMeta) {
    return this.users.update(p, dto, meta);
  }
}

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
