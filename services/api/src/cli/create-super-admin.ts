/**
 * Creates the first platform staff member (Super Admin). There is NO default password:
 * the command prints a one-time invitation link; the person sets their own password and then must enrol MFA.
 *
 *   pnpm --filter @cafeos/api cli:create-super-admin -- --email owner@example.com --name "Platform Owner"
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { loadEnv } from '../config';
import { PlatformTenantsService } from '../modules/tenants';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const email = arg('email')?.trim().toLowerCase();
  const name = arg('name')?.trim();
  const role = (arg('role') ?? 'SUPER_ADMIN') as 'SUPER_ADMIN' | 'SUPPORT' | 'BILLING';
  if (!email || !name)
    throw new Error(
      'Usage: --email <email> --name <display name> [--role SUPER_ADMIN|SUPPORT|BILLING]',
    );
  const config = loadEnv();
  const app = await NestFactory.createApplicationContext(AppModule.forRoot(config), {
    logger: ['error', 'warn'],
  });
  try {
    const result = await app
      .get(PlatformTenantsService)
      .createPlatformStaff(email, name, role, null);
    if (result.inviteToken) {
      console.log(
        `Platform staff created. One-time invitation link (valid 7 days, shown only now):`,
      );
      console.log(`${config.appWebUrl}/accept-invite?token=${result.inviteToken}`);
    } else {
      console.log(
        'Existing user promoted to platform staff. They can sign in with their current password.',
      );
    }
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
