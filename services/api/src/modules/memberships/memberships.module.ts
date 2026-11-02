import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { createStaffSchema, setRolePermissionsSchema, updateStaffSchema } from '@cafeos/validation';
import {
  Client,
  type ClientMeta,
  CurrentTenant,
  RequirePermissions,
  RequireStepUp,
  type TenantCtx,
} from '../../common';
import { AuditModule } from '../audit';
import { AuthModule } from '../auth';
import { MembershipsService } from './memberships.service';
import { RolesService } from './roles.service';

class CreateStaffDto extends createZodDto(createStaffSchema) {}
class UpdateStaffDto extends createZodDto(updateStaffSchema) {}
class SetRolePermissionsDto extends createZodDto(setRolePermissionsSchema) {}

@ApiTags('staff')
@ApiBearerAuth()
@Controller('staff')
export class StaffController {
  constructor(private readonly memberships: MembershipsService) {}

  @Get()
  @RequirePermissions('staff:read')
  list(@CurrentTenant() ctx: TenantCtx) {
    return this.memberships.list(ctx);
  }

  @Post()
  @RequirePermissions('staff:manage')
  @RequireStepUp()
  create(@CurrentTenant() ctx: TenantCtx, @Body() dto: CreateStaffDto, @Client() meta: ClientMeta) {
    return this.memberships.create(ctx, dto, meta);
  }

  @Patch(':id')
  @RequirePermissions('staff:manage')
  @RequireStepUp()
  update(
    @CurrentTenant() ctx: TenantCtx,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffDto,
    @Client() meta: ClientMeta,
  ) {
    return this.memberships.update(ctx, id, dto, meta);
  }

  @Delete(':id')
  @RequirePermissions('staff:manage')
  @RequireStepUp()
  @HttpCode(204)
  async remove(
    @CurrentTenant() ctx: TenantCtx,
    @Param('id', ParseUUIDPipe) id: string,
    @Client() meta: ClientMeta,
  ): Promise<void> {
    await this.memberships.remove(ctx, id, meta);
  }
}

@ApiTags('roles')
@ApiBearerAuth()
@Controller()
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get('roles')
  @RequirePermissions('roles:read')
  list(@CurrentTenant() ctx: TenantCtx) {
    return this.roles.list(ctx);
  }

  @Get('permissions')
  @RequirePermissions('roles:read')
  permissions(@CurrentTenant() ctx: TenantCtx) {
    return this.roles.permissions(ctx);
  }

  @Put('roles/:id/permissions')
  @RequirePermissions('roles:manage')
  @RequireStepUp()
  setPermissions(
    @CurrentTenant() ctx: TenantCtx,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetRolePermissionsDto,
    @Client() meta: ClientMeta,
  ) {
    return this.roles.setPermissions(ctx, id, dto.permissions, meta);
  }
}

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [StaffController, RolesController],
  providers: [MembershipsService, RolesService],
  exports: [MembershipsService, RolesService],
})
export class MembershipsModule {}
