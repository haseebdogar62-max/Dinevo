import { Module } from '@nestjs/common';
import { AuditModule } from '../audit';
import { AuthModule } from '../auth';
import {
  PlatformOverviewController,
  PlatformTenantsController,
  TenantsController,
} from './tenants.controller';
import { PlatformTenantsService, TenantsService } from './tenants.service';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [TenantsController, PlatformTenantsController, PlatformOverviewController],
  providers: [TenantsService, PlatformTenantsService],
  exports: [TenantsService, PlatformTenantsService],
})
export class TenantsModule {}
