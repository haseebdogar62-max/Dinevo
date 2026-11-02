import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { auditQuerySchema } from '@cafeos/validation';
import { CurrentTenant, PlatformOnly, RequirePermissions, type TenantCtx } from '../../common';
import { type AuditPage, AuditService } from './audit.service';

export class AuditQueryDto extends createZodDto(auditQuerySchema) {}

@ApiTags('audit')
@ApiBearerAuth()
@Controller()
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** Read-only. There is no route that edits or deletes audit rows. */
  @Get('audit-logs')
  @RequirePermissions('audit:read')
  list(@CurrentTenant() ctx: TenantCtx, @Query() query: AuditQueryDto): Promise<AuditPage> {
    return this.audit.listForTenant(ctx, query);
  }

  @Get('platform/audit-logs')
  @PlatformOnly('platform:audit_read')
  listPlatform(@Query() query: AuditQueryDto): Promise<AuditPage> {
    return this.audit.listPlatform(query);
  }
}
