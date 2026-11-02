import { createZodDto } from 'nestjs-zod';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  mfaVerifySchema,
  reauthSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  switchTenantSchema,
  totpActivateSchema,
} from '@cafeos/validation';
import { z } from 'zod';

export class RegisterDto extends createZodDto(registerSchema) {}
export class LoginDto extends createZodDto(loginSchema) {}
export class MfaVerifyDto extends createZodDto(mfaVerifySchema) {}
export class RefreshDto extends createZodDto(refreshSchema) {}
export class ReauthDto extends createZodDto(reauthSchema) {}
export class ForgotPasswordDto extends createZodDto(forgotPasswordSchema) {}
export class ResetPasswordDto extends createZodDto(resetPasswordSchema) {}
export class ChangePasswordDto extends createZodDto(changePasswordSchema) {}
export class SwitchTenantDto extends createZodDto(switchTenantSchema) {}
export class TotpActivateDto extends createZodDto(
  totpActivateSchema.extend({ deviceLabel: z.string().trim().max(80).optional() }),
) {}
