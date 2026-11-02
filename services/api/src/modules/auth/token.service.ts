import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { importPKCS8, importSPKI, jwtVerify, type KeyLike, SignJWT } from 'jose';
import { randomUUID } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../../config';
import { E, type TokenType } from '../../common';

const ISSUER = 'cafeos';
const AUDIENCE = 'cafeos-api';
const CHALLENGE_TTL_SECONDS = 300;

export interface VerifiedToken {
  sub: string;
  tt: TokenType;
  sid: string | null;
  tid: string | null;
  amr: string[];
}

/** Ed25519 (EdDSA) signed JWTs: short-lived access tokens and single-purpose MFA / enrolment challenge tokens. */
@Injectable()
export class TokenService implements OnModuleInit {
  private privateKey!: KeyLike;
  private publicKey!: KeyLike;

  constructor(@Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  async onModuleInit(): Promise<void> {
    this.privateKey = await importPKCS8(this.cfg.jwt.privateKeyPem, 'EdDSA');
    this.publicKey = await importSPKI(this.cfg.jwt.publicKeyPem, 'EdDSA');
  }

  get accessTtlSeconds(): number {
    return this.cfg.jwt.accessTtlSeconds;
  }

  private sign(
    claims: Record<string, unknown>,
    subject: string,
    ttlSeconds: number,
  ): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'EdDSA', kid: this.cfg.jwt.kid })
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setSubject(subject)
      .setIssuedAt(now)
      .setExpirationTime(now + ttlSeconds)
      .setJti(randomUUID())
      .sign(this.privateKey);
  }

  signAccess(p: {
    userId: string;
    sessionId: string;
    tenantId: string | null;
    amr: string[];
  }): Promise<string> {
    return this.sign(
      { tt: 'access', sid: p.sessionId, amr: p.amr, ...(p.tenantId ? { tid: p.tenantId } : {}) },
      p.userId,
      this.cfg.jwt.accessTtlSeconds,
    );
  }

  /** Short-lived token that only allows finishing MFA ("mfa") or enrolling MFA ("enroll"). */
  signChallenge(type: 'mfa' | 'enroll', userId: string): Promise<string> {
    return this.sign({ tt: type }, userId, CHALLENGE_TTL_SECONDS);
  }

  async verify(token: string, allowed: TokenType[]): Promise<VerifiedToken> {
    try {
      const { payload } = await jwtVerify(token, this.publicKey, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ['EdDSA'],
        clockTolerance: 5,
      });
      const tt = payload.tt;
      if (typeof payload.sub !== 'string' || (tt !== 'access' && tt !== 'mfa' && tt !== 'enroll'))
        throw new Error('bad claims');
      if (!allowed.includes(tt)) throw new Error('wrong token type');
      if (tt === 'access' && typeof payload.sid !== 'string') throw new Error('missing session');
      return {
        sub: payload.sub,
        tt,
        sid: typeof payload.sid === 'string' ? payload.sid : null,
        tid: typeof payload.tid === 'string' ? payload.tid : null,
        amr: Array.isArray(payload.amr)
          ? payload.amr.filter((a): a is string => typeof a === 'string')
          : [],
      };
    } catch {
      throw E.invalidToken();
    }
  }
}
