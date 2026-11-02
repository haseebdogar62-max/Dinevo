/**
 * Provisions a restaurant from the terminal, as a platform operator would (support, onboarding scripts, browser tests).
 * The owner receives a one-time invitation link; there is no default password. The action is audited like any
 * other platform action and is attributed to an existing Super Admin.
 *
 *   node --env-file=.env dist/cli/create-tenant.js --as admin@cafeos.example --name "Cafe Lahore" \
 *        --slug cafe-lahore --owner-email owner@example.com --owner-name "Owner Name"
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { loadEnv } from '../config';
import { LogMailer } from '../common';
import { AuthDb } from '../database';
import { PlatformTenantsService } from '../modules/tenants';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const as = arg('as')?.trim().toLowerCase();
  const name = arg('name')?.trim();
  const slug = arg('slug')?.trim();
  const ownerEmail = arg('owner-email')?.trim().toLowerCase();
  const ownerName = arg('owner-name')?.trim();
  if (!as || !name || !slug || !ownerEmail || !ownerName) {
    throw new Error(
      'Usage: --as <super admin email> --name <restaurant name> --slug <address> --owner-email <email> --owner-name <name>',
    );
  }
  const config = loadEnv();
  const app = await NestFactory.createApplicationContext(AppModule.forRoot(config), {
    logger: ['error', 'warn'],
  });
  try {
    const actor = await app.get(AuthDb).client.user.findFirst({
      where: { email: as, deletedAt: null, platformStaff: { is: { platformRole: 'SUPER_ADMIN' } } },
      select: { id: true },
    });
    if (!actor) throw new Error(`No Super Admin with email ${as}`);
    await app
      .get(PlatformTenantsService)
      .create({ userId: actor.id }, { name, slug, ownerEmail, ownerName });
    const invite = app.get(LogMailer).latest(ownerEmail, 'invite');
    if (invite) {
      console.log(
        'Restaurant created. One-time owner invitation link (valid 7 days, shown only now):',
      );
      console.log(`${config.appWebUrl}/accept-invite?token=${invite.data.token}`);
    } else {
      console.log('Restaurant created. The owner already has an account and can sign in.');
    }
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
