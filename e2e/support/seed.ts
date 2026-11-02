import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { api, cli, enrolMfa, stepUp, tokenFrom } from './api';
import { ENV, PASSWORD } from './env';
import { issueToken } from './totp';

export interface Account {
  email: string;
  name: string;
  password: string;
  secret?: string;
}
export interface Fixtures {
  runId: string;
  superAdmin: Account;
  owner: Account & { tenantId: string; tenantName: string; slug: string };
  manager: Account;
  customer: Account;
  /** A second restaurant owner, to prove one restaurant cannot see another's data. */
  otherOwner: Account & { tenantId: string; tenantName: string; slug: string };
}

export const FIXTURE_FILE = resolve(__dirname, '../.fixtures/fixtures.json');

export function loadFixtures(): Fixtures {
  if (!existsSync(FIXTURE_FILE))
    throw new Error(
      'Fixtures missing. Run the suite through `playwright test` so global setup can create them.',
    );
  return JSON.parse(readFileSync(FIXTURE_FILE, 'utf8')) as Fixtures;
}

async function setPassword(email: string, token: string): Promise<void> {
  const r = await api('POST', '/auth/password/reset', { body: { token, newPassword: PASSWORD } });
  if (r.status !== 204) throw new Error(`could not set password for ${email} (${r.status})`);
}

/** Builds a real Super Admin, two restaurants with owners, a manager and a customer, all through real API flows. */
export async function seed(): Promise<Fixtures> {
  const health = await fetch(ENV.api.replace('/api/v1', '/health/live')).catch(() => null);
  if (!health?.ok)
    throw new Error(
      `The API is not running at ${ENV.api}. Start it with infrastructure/scripts/dev-stack.sh up`,
    );

  const runId = randomBytes(3).toString('hex');
  const domain = 'e2e.cafeos.dev';

  // 1. Super Admin: created by the operator CLI (no default password), then invited, enrolled in MFA.
  const sa: Account = {
    email: `sa-${runId}@${domain}`,
    name: 'Platform Admin',
    password: PASSWORD,
  };
  const saOut = cli('create-super-admin', ['--email', sa.email, '--name', sa.name]);
  await setPassword(sa.email, tokenFrom(saOut));
  sa.secret = (await enrolMfa(sa.email)).secret;

  // 2. Two restaurants provisioned the same way support would, each with an owner.
  const makeTenant = async (label: string) => {
    const slug = `e2e-${label}-${runId}`;
    const email = `owner-${label}-${runId}@${domain}`;
    const name = `Cafe ${label} ${runId}`;
    const out = cli('create-tenant', [
      '--as',
      sa.email,
      '--name',
      name,
      '--slug',
      slug,
      '--owner-email',
      email,
      '--owner-name',
      `Owner ${label}`,
    ]);
    await setPassword(email, tokenFrom(out));
    const { secret, session } = await enrolMfa(email);
    const tenantId = session.activeTenantId ?? session.memberships[0]?.tenantId;
    if (!tenantId) throw new Error('owner has no restaurant');
    return {
      account: {
        email,
        name: `Owner ${label}`,
        password: PASSWORD,
        secret,
        tenantId,
        tenantName: name,
        slug,
      },
      session,
    };
  };
  const a = await makeTenant('a');
  const b = await makeTenant('b');

  // 3. A manager invited by owner A (the e-mail token is prepared directly: mail delivery is a later phase).
  const manager: Account = {
    email: `manager-${runId}@${domain}`,
    name: 'Manager One',
    password: PASSWORD,
  };
  await stepUp(a.session.accessToken, a.account.email, a.account.secret);
  const invited = await api('POST', '/staff', {
    token: a.session.accessToken,
    body: {
      email: manager.email,
      displayName: manager.name,
      roleCodes: ['MANAGER'],
      allBranches: true,
    },
  });
  if (invited.status !== 201)
    throw new Error(`could not invite manager (${invited.status}) ${JSON.stringify(invited.body)}`);
  await setPassword(manager.email, await issueToken(manager.email, 'INVITE'));

  // 4. A customer who registered herself.
  const customer: Account = {
    email: `customer-${runId}@${domain}`,
    name: 'Customer One',
    password: PASSWORD,
  };
  const reg = await api('POST', '/auth/register', {
    body: { email: customer.email, password: PASSWORD, displayName: customer.name },
  });
  if (reg.status !== 202) throw new Error(`could not register customer (${reg.status})`);

  const fx: Fixtures = {
    runId,
    superAdmin: sa,
    owner: a.account,
    manager,
    customer,
    otherOwner: b.account,
  };
  mkdirSync(dirname(FIXTURE_FILE), { recursive: true });
  writeFileSync(FIXTURE_FILE, JSON.stringify(fx, null, 2));
  return fx;
}
