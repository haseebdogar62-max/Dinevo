import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { z } from 'zod';

const bool = (def: 'true' | 'false') =>
  z
    .enum(['true', 'false'])
    .default(def)
    .transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  PUBLIC_API_URL: z.string().default('http://localhost:4000'),
  APP_WEB_URL: z.string().default('http://localhost:3001'),
  CORS_ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:3001,http://localhost:3002'),
  TRUST_PROXY: z.string().default('false'),
  BODY_LIMIT: z
    .string()
    .regex(/^\d+(kb|mb)$/i)
    .default('100kb'),
  SWAGGER_ENABLED: z.enum(['true', 'false']).optional(),

  DATABASE_URL: z.string().min(1),
  DATABASE_AUTH_URL: z.string().min(1),
  DATABASE_PLATFORM_URL: z.string().min(1),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),

  REDIS_URL: z.string().optional(),
  RATE_LIMIT_ENABLED: bool('true'),

  JWT_ACCESS_PRIVATE_KEY_B64: z.string().optional(),
  JWT_ACCESS_PUBLIC_KEY_B64: z.string().optional(),
  JWT_ACCESS_KID: z.string().min(1).default('k1'),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  MFA_ENCRYPTION_KEY_B64: z.string().optional(),

  ARGON2_MEMORY_KIB: z.coerce.number().int().min(1024).max(1048576).default(19456),
  ARGON2_TIME_COST: z.coerce.number().int().min(1).max(10).default(2),
  ARGON2_PARALLELISM: z.coerce.number().int().min(1).max(16).default(1),
  LOGIN_MAX_FAILURES: z.coerce.number().int().min(3).max(20).default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),

  MAIL_TRANSPORT: z.enum(['log']).default('log'),
});

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  isProduction: boolean;
  port: number;
  logLevel: string;
  publicApiUrl: string;
  appWebUrl: string;
  corsOrigins: string[];
  trustProxy: string;
  bodyLimit: string;
  swaggerEnabled: boolean;
  databaseUrl: string;
  databaseAuthUrl: string;
  databasePlatformUrl: string;
  dbPoolMax: number;
  redisUrl?: string;
  rateLimitEnabled: boolean;
  jwt: {
    privateKeyPem: string;
    publicKeyPem: string;
    kid: string;
    accessTtlSeconds: number;
    refreshTtlDays: number;
  };
  mfaKey: Buffer;
  argon2: { memoryCost: number; timeCost: number; parallelism: number };
  login: { maxFailures: number; lockMinutes: number };
  mailTransport: 'log';
}

export class ConfigError extends Error {}

/** Validates the environment. Throws ConfigError with a readable list of problems (the app refuses to start). */
export function loadEnv(raw: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new ConfigError(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  const e = parsed.data;
  const isProduction = e.NODE_ENV === 'production';
  const problems: string[] = [];

  const corsOrigins = e.CORS_ALLOWED_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (corsOrigins.includes('*')) problems.push('CORS_ALLOWED_ORIGINS must not contain "*"');

  let privateKeyPem: string;
  let publicKeyPem: string;
  if (e.JWT_ACCESS_PRIVATE_KEY_B64 && e.JWT_ACCESS_PUBLIC_KEY_B64) {
    privateKeyPem = Buffer.from(e.JWT_ACCESS_PRIVATE_KEY_B64, 'base64').toString('utf8');
    publicKeyPem = Buffer.from(e.JWT_ACCESS_PUBLIC_KEY_B64, 'base64').toString('utf8');
    if (!privateKeyPem.includes('PRIVATE KEY') || !publicKeyPem.includes('PUBLIC KEY')) {
      problems.push('JWT_ACCESS_*_KEY_B64 must be base64 encoded PEM keys');
    }
  } else if (isProduction) {
    problems.push(
      'JWT_ACCESS_PRIVATE_KEY_B64 and JWT_ACCESS_PUBLIC_KEY_B64 are required in production',
    );
    privateKeyPem = publicKeyPem = '';
  } else {
    // Development/test only: ephemeral signing key. Tokens stop working when the process restarts.
    const kp = generateKeyPairSync('ed25519');
    privateKeyPem = kp.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    publicKeyPem = kp.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  }

  let mfaKey: Buffer;
  if (e.MFA_ENCRYPTION_KEY_B64) {
    mfaKey = Buffer.from(e.MFA_ENCRYPTION_KEY_B64, 'base64');
    if (mfaKey.length !== 32)
      problems.push('MFA_ENCRYPTION_KEY_B64 must decode to exactly 32 bytes');
  } else if (isProduction) {
    problems.push('MFA_ENCRYPTION_KEY_B64 is required in production');
    mfaKey = Buffer.alloc(32);
  } else {
    mfaKey = randomBytes(32);
  }

  if (isProduction && !e.REDIS_URL)
    problems.push('REDIS_URL is required in production (rate limiting)');
  if (isProduction && !e.RATE_LIMIT_ENABLED)
    problems.push('RATE_LIMIT_ENABLED cannot be false in production');
  if (
    isProduction &&
    new Set([e.DATABASE_URL, e.DATABASE_AUTH_URL, e.DATABASE_PLATFORM_URL]).size < 3
  ) {
    problems.push(
      'DATABASE_URL, DATABASE_AUTH_URL and DATABASE_PLATFORM_URL must use three different database roles',
    );
  }
  if (problems.length > 0) {
    throw new ConfigError(
      `Invalid environment configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`,
    );
  }

  return {
    nodeEnv: e.NODE_ENV,
    isProduction,
    port: e.PORT,
    logLevel: e.LOG_LEVEL,
    publicApiUrl: e.PUBLIC_API_URL,
    appWebUrl: e.APP_WEB_URL,
    corsOrigins,
    trustProxy: e.TRUST_PROXY,
    bodyLimit: e.BODY_LIMIT,
    swaggerEnabled: e.SWAGGER_ENABLED ? e.SWAGGER_ENABLED === 'true' : !isProduction,
    databaseUrl: e.DATABASE_URL,
    databaseAuthUrl: e.DATABASE_AUTH_URL,
    databasePlatformUrl: e.DATABASE_PLATFORM_URL,
    dbPoolMax: e.DB_POOL_MAX,
    redisUrl: e.REDIS_URL,
    rateLimitEnabled: e.RATE_LIMIT_ENABLED,
    jwt: {
      privateKeyPem,
      publicKeyPem,
      kid: e.JWT_ACCESS_KID,
      accessTtlSeconds: e.ACCESS_TOKEN_TTL_SECONDS,
      refreshTtlDays: e.REFRESH_TOKEN_TTL_DAYS,
    },
    mfaKey,
    argon2: {
      memoryCost: e.ARGON2_MEMORY_KIB,
      timeCost: e.ARGON2_TIME_COST,
      parallelism: e.ARGON2_PARALLELISM,
    },
    login: { maxFailures: e.LOGIN_MAX_FAILURES, lockMinutes: e.LOGIN_LOCK_MINUTES },
    mailTransport: e.MAIL_TRANSPORT,
  };
}

export const APP_CONFIG = Symbol('APP_CONFIG');
