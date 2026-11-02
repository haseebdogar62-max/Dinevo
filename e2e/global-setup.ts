import { seed } from './support/seed';

export default async function globalSetup(): Promise<void> {
  // Debugging aid: reuse the previous run's accounts.
  if (process.env.E2E_SKIP_SEED === '1') return;
  await seed();
}
