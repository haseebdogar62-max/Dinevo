import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AllowTokenTypes,
  Authenticated,
  Client,
  type ClientMeta,
  CurrentPrincipal,
  type Principal,
  Public,
  RateLimit,
  RequireStepUp,
} from '../../common';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  MfaVerifyDto,
  ReauthDto,
  RefreshDto,
  RegisterDto,
  ResetPasswordDto,
  SwitchTenantDto,
  TotpActivateDto,
} from './dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Public()
  @HttpCode(202)
  @RateLimit({
    name: 'register',
    rules: [{ by: 'ip', limit: 10, windowSec: 3600 }],
    failClosed: true,
  })
  async register(@Body() dto: RegisterDto, @Client() meta: ClientMeta) {
    await this.auth.register(dto, meta);
    return { message: 'Registration received. You can now sign in.' };
  }

  @Post('login')
  @Public()
  @HttpCode(200)
  @RateLimit({
    name: 'login',
    rules: [
      { by: 'ip', limit: 30, windowSec: 900 },
      { by: 'email', limit: 10, windowSec: 900 },
    ],
    failClosed: true,
  })
  login(@Body() dto: LoginDto, @Client() meta: ClientMeta) {
    return this.auth.login(dto, meta);
  }

  @Post('mfa/verify')
  @Public()
  @HttpCode(200)
  @RateLimit({
    name: 'mfa-verify',
    rules: [{ by: 'ip', limit: 30, windowSec: 900 }],
    failClosed: true,
  })
  verifyMfa(@Body() dto: MfaVerifyDto, @Client() meta: ClientMeta) {
    return this.auth.verifyMfa(dto, meta);
  }

  @Post('refresh')
  @Public()
  @HttpCode(200)
  @RateLimit({ name: 'refresh', rules: [{ by: 'ip', limit: 120, windowSec: 60 }] })
  refresh(@Body() dto: RefreshDto, @Client() meta: ClientMeta) {
    return this.auth.refresh(dto.refreshToken, meta);
  }

  @Post('logout')
  @Authenticated()
  @ApiBearerAuth()
  @HttpCode(204)
  async logout(@CurrentPrincipal() p: Principal, @Client() meta: ClientMeta): Promise<void> {
    await this.auth.logout(p, meta);
  }

  @Post('logout-all')
  @Authenticated()
  @ApiBearerAuth()
  async logoutAll(@CurrentPrincipal() p: Principal, @Client() meta: ClientMeta) {
    return { revokedSessions: await this.auth.logoutAll(p, meta) };
  }

  @Post('reauth')
  @Authenticated()
  @ApiBearerAuth()
  @HttpCode(200)
  @RateLimit({ name: 'reauth', rules: [{ by: 'ip', limit: 20, windowSec: 900 }], failClosed: true })
  reauth(@CurrentPrincipal() p: Principal, @Body() dto: ReauthDto, @Client() meta: ClientMeta) {
    return this.auth.reauthenticate(p, dto, meta);
  }

  @Post('switch-tenant')
  @Authenticated()
  @ApiBearerAuth()
  @HttpCode(200)
  switchTenant(
    @CurrentPrincipal() p: Principal,
    @Body() dto: SwitchTenantDto,
    @Client() meta: ClientMeta,
  ) {
    return this.auth.switchTenant(p, dto.tenantId, meta);
  }

  @Post('password/forgot')
  @Public()
  @HttpCode(202)
  @RateLimit({
    name: 'password-forgot',
    rules: [
      { by: 'ip', limit: 10, windowSec: 900 },
      { by: 'email', limit: 5, windowSec: 3600 },
    ],
    failClosed: true,
  })
  async forgot(@Body() dto: ForgotPasswordDto, @Client() meta: ClientMeta) {
    await this.auth.forgotPassword(dto.email, meta);
    return { message: 'If an account exists for this email, a reset link has been sent.' };
  }

  @Post('password/reset')
  @Public()
  @HttpCode(204)
  @RateLimit({
    name: 'password-reset',
    rules: [{ by: 'ip', limit: 20, windowSec: 900 }],
    failClosed: true,
  })
  async reset(@Body() dto: ResetPasswordDto, @Client() meta: ClientMeta): Promise<void> {
    await this.auth.resetPassword(dto.token, dto.newPassword, meta);
  }

  @Post('password/change')
  @Authenticated()
  @ApiBearerAuth()
  @HttpCode(204)
  @RateLimit({
    name: 'password-change',
    rules: [{ by: 'ip', limit: 20, windowSec: 900 }],
    failClosed: true,
  })
  async change(
    @CurrentPrincipal() p: Principal,
    @Body() dto: ChangePasswordDto,
    @Client() meta: ClientMeta,
  ): Promise<void> {
    await this.auth.changePassword(p, dto, meta);
  }
}

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth/mfa')
export class MfaController {
  constructor(private readonly auth: AuthService) {}

  /** Start TOTP enrolment. Accepts a normal access token or the enrolment token returned at first login. */
  @Post('totp/enroll')
  @Authenticated()
  @AllowTokenTypes('access', 'enroll')
  @HttpCode(200)
  @RateLimit({
    name: 'mfa-enroll',
    rules: [{ by: 'ip', limit: 20, windowSec: 900 }],
    failClosed: true,
  })
  enroll(@CurrentPrincipal() p: Principal) {
    return this.auth.beginMfaEnrollment(p);
  }

  @Post('totp/activate')
  @Authenticated()
  @AllowTokenTypes('access', 'enroll')
  @HttpCode(200)
  @RateLimit({
    name: 'mfa-activate',
    rules: [{ by: 'ip', limit: 20, windowSec: 900 }],
    failClosed: true,
  })
  activate(
    @CurrentPrincipal() p: Principal,
    @Body() dto: TotpActivateDto,
    @Client() meta: ClientMeta,
  ) {
    return this.auth.activateMfa(p, dto.code, meta, dto.deviceLabel);
  }

  @Post('backup-codes/regenerate')
  @Authenticated()
  @RequireStepUp()
  @HttpCode(200)
  async regenerate(@CurrentPrincipal() p: Principal, @Client() meta: ClientMeta) {
    return { backupCodes: await this.auth.regenerateBackupCodes(p, meta) };
  }

  @Post('totp/disable')
  @Authenticated()
  @RequireStepUp()
  @HttpCode(204)
  async disable(@CurrentPrincipal() p: Principal, @Client() meta: ClientMeta): Promise<void> {
    await this.auth.disableMfa(p, meta);
  }
}

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth/sessions')
export class SessionsController {
  constructor(
    private readonly sessions: SessionService,
    private readonly auth: AuthService,
  ) {}

  @Get()
  @Authenticated()
  list(@CurrentPrincipal() p: Principal) {
    return this.sessions.list(p.userId, p.sessionId);
  }

  @Delete(':id')
  @Authenticated()
  @HttpCode(204)
  async revoke(
    @CurrentPrincipal() p: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Client() meta: ClientMeta,
  ): Promise<void> {
    await this.auth.revokeSession(p, id, meta);
  }
}
