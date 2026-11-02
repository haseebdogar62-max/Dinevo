import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { RateLimitGuard } from '../../common';
import { AuditModule } from '../audit';
import { AccessGuard } from './access.guard';
import { AccessService } from './access.service';
import { AuthController, MfaController, SessionsController } from './auth.controller';
import { AuthService } from './auth.service';
import { IdentityService } from './identity.service';
import { MfaService } from './mfa.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';
import { TokenService } from './token.service';

@Module({
  imports: [AuditModule],
  controllers: [AuthController, MfaController, SessionsController],
  providers: [
    TokenService,
    PasswordService,
    SessionService,
    MfaService,
    IdentityService,
    AccessService,
    AuthService,
    // Global guards run in this order: rate limit first, then authentication and authorization.
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
  exports: [AuthService, AccessService, IdentityService, PasswordService, SessionService],
})
export class AuthModule {}
