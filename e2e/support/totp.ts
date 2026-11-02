import * as OTPAuth from 'otpauth';
import { Client } from 'pg';
import { createHash, randomBytes } from 'node:crypto';
import { ENV } from './env';

export function totp(secretBase32: string, stepOffset = 0): string {
  return new OTPAuth.TOTP({
    secret: OTPAuth.Secret.fromBase32(secretBase32),
    digits: 6,
    period: 30,
    algorithm: 'SHA1',
  }).generate({
    timestamp: Date.now() + stepOffset * 30_000,
  });
}

async function withDb<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const c = new Client({ connectionString: ENV.dbUrl });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

/**
 * A code the server will accept right now. The API refuses to accept the same TOTP step twice (replay
 * protection), so before each code we clear the "last used step" for this test user. This is test-fixture
 * preparation only: a real person simply waits for the next 30 second code.
 */
export async function freshCode(email: string, secret: string): Promise<string> {
  await withDb((c) =>
    c.query(
      'update mfa_factors set last_used_step = null where user_id = (select id from users where email = $1)',
      [email],
    ),
  );
  return totp(secret);
}

/**
 * Stands in for the e-mail a user would receive (mail delivery is a Phase 6 feature): stores a single-use
 * password-reset or invitation token for a user, exactly as the API stores one, and returns the raw token.
 */
export async function issueToken(
  email: string,
  purpose: 'RESET' | 'INVITE' = 'RESET',
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(token).digest('hex');
  await withDb((c) =>
    c.query(
      "insert into password_resets (user_id, token_hash, purpose, expires_at) select id, $2, $3, now() + interval '30 minutes' from users where email = $1",
      [email, hash, purpose],
    ),
  );
  return token;
}

export async function sql<T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  return withDb(async (c) => (await c.query(text, params)).rows as T[]);
}
