import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import {
  createTenantSchema,
  listTenantsQuerySchema,
  setTenantStatusSchema,
  updateTenantSchema,
} from '@cafeos/validation';
import {
  Client,
  type ClientMeta,
  CurrentPrincipal,
  CurrentTenant,
  PlatformOnly,
  type Principal,
  RequirePermissions,
  RequireStepUp,
  type TenantCtx,
} from '../../common';
import { PlatformTenantsService, TenantsService } from './tenants.service';

class UpdateTenantDto extends createZodDto(updateTenantSchema) {}
class CreateTenantDto extends createZodDto(createTenantSchema) {}
class ListTenantsDto extends createZodDto(listTenantsQuerySchema) {}
class SetTenantStatusDto extends createZodDto(setTenantStatusSchema) {}

@ApiTags('tenant')
@ApiBearerAuth()
@Controller('tenant')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Get()
  @RequirePermissions('tenant:read')
  current(@CurrentTenant() ctx: TenantCtx) {
    return this.tenants.current(ctx);
  }

  @Patch()
  @RequirePermissions('tenant:update')
  update(
    @CurrentTenant() ctx: TenantCtx,
    @Body() dto: UpdateTenantDto,
    @Client() meta: ClientMeta,
  ) {
    return this.tenants.update(ctx, dto, meta);
  }
}

@ApiTags('platform')
@ApiBearerAuth()
@Controller('platform/tenants')
export class PlatformTenantsController {
  constructor(private readonly tenants: PlatformTenantsService) {}

  @Post()
  @PlatformOnly('platform:tenants_manage')
  @RequireStepUp()
  create(
    @CurrentPrincipal() p: Principal,
    @Body() dto: CreateTenantDto,
    @Client() meta: ClientMeta,
  ) {
    return this.tenants.create(
      { userId: p.userId, requestId: meta.requestId, ip: meta.ip, userAgent: meta.userAgent },
      dto,
    );
  }

  @Get()
  @PlatformOnly('platform:tenants_read')
  list(@Query() query: ListTenantsDto) {
    return this.tenants.list(query);
  }

  @Get(':id')
  @PlatformOnly('platform:tenants_read')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenants.get(id);
  }

  @Patch(':id/status')
  @PlatformOnly('platform:tenants_manage')
  @RequireStepUp()
  @HttpCode(200)
  setStatus(
    @CurrentPrincipal() p: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetTenantStatusDto,
    @Client() meta: ClientMeta,
  ) {
    return this.tenants.setStatus(
      { userId: p.userId, requestId: meta.requestId, ip: meta.ip, userAgent: meta.userAgent },
      id,
      dto,
    );
  }
}

@ApiTags('platform')
@ApiBearerAuth()
@Controller('platform')
export class PlatformOverviewController {
  constructor(private readonly tenants: PlatformTenantsService) {}

  @Get('overview')
  @PlatformOnly('platform:tenants_read')
  overview() {
    return this.tenants.overview();
  }
}
