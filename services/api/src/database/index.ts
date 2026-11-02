export {
  AppDb,
  AuthDb,
  DatabaseModule,
  PlatformDb,
  type PlatformActor,
  type PlatformAudit,
  type Tx,
} from './database.module';

/** Columns of `users` that the tenant and platform planes are allowed to read (no password hash, no lockout data). */
export const USER_DIRECTORY_SELECT = {
  id: true,
  email: true,
  displayName: true,
  phone: true,
  locale: true,
  status: true,
  mfaEnabled: true,
  lastLoginAt: true,
  createdAt: true,
} as const;
