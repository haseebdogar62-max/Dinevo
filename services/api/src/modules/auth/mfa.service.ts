import { Inject, Injectable } from '@nestjs/common';
import * as OTPAuth from 'otpauth';
import { createHmac, randomInt } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../../config';
import { decryptSecret, E, encryptSecret, hmacHex } from '../../common';
import { AuthDb } from '../../database';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
const BACKUP_CODE_COUNT = 10;
const PERIOD = 30;

function newBackupCode(): string {
  let s = '';
  for (let i = 0; i < 12; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}
const normalizeBackup = (code: string): string => code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

/** TOTP (RFC 6238) and single-use backup codes. TOTP secrets are encrypted at rest (AES-256-GCM). */
@Injectable()
export class MfaService {
  private readonly backupKey: Buffer;

  constructor(
    private readonly db: AuthDb,
    @Inject(APP_CONFIG) private readonly cfg: AppConfig,
  ) {
    this.backupKey = createHmac('sha256', cfg.mfaKey).update('cafeos:backup-codes:v1').digest();
  }

  private totpFor(base32: string, label: string): OTPAuth.TOTP {
    return new OTPAuth.TOTP({
      issuer: 'CafeOS',
      label,
      algorithm: 'SHA1',
      digits: 6,
      period: PERIOD,
      secret: OTPAuth.Secret.fromBase32(base32),
    });
  }

  async beginEnrollment(
    userId: string,
    email: string,
  ): Promise<{ secret: string; otpauthUrl: string }> {
    await this.db.client.mfaFactor.updateMany({
      where: { userId, confirmedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const secret = new OTPAuth.Secret({ size: 20 });
    await this.db.client.mfaFactor.createMany({
      data: [
        {
          userId,
          type: 'TOTP',
          secretCiphertext: encryptSecret(this.cfg.mfaKey, secret.base32),
          label: 'Authenticator app',
        },
      ],
    });
    return { secret: secret.base32, otpauthUrl: this.totpFor(secret.base32, email).toString() };
  }

  /** Returns the matched time step, or null when the code is wrong. */
  private matchStep(ciphertext: string, code: string): number | null {
    const base32 = decryptSecret(this.cfg.mfaKey, ciphertext);
    const delta = this.totpFor(base32, 'cafeos').validate({ token: code, window: 1 });
    if (delta === null) return null;
    return Math.floor(Date.now() / 1000 / PERIOD) + delta;
  }

  /** A time step can be used once (replay protection). */
  private async consumeStep(factorId: string, step: number): Promise<boolean> {
    const result = await this.db.client.mfaFactor.updateMany({
      where: { id: factorId, OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: BigInt(step) } }] },
      data: { lastUsedStep: BigInt(step) },
    });
    return result.count === 1;
  }

  /** Confirms enrolment. Returns the one-time backup codes (shown once, stored only as HMACs). */
  async activate(userId: string, code: string): Promise<string[]> {
    const factor = await this.db.client.mfaFactor.findFirst({
      where: { userId, confirmedAt: null, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!factor) throw E.badRequest('No MFA enrolment in progress');
    const step = this.matchStep(factor.secretCiphertext, code);
    if (step === null) throw E.mfaInvalid();
    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx.mfaFactor.updateMany({
        where: { userId, id: { not: factor.id }, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.mfaFactor.update({
        where: { id: factor.id },
        data: { confirmedAt: now, lastUsedStep: BigInt(step) },
      });
      await tx.user.update({ where: { id: userId }, data: { mfaEnabled: true } });
    });
    return this.replaceBackupCodes(userId);
  }

  async replaceBackupCodes(userId: string): Promise<string[]> {
    const codes = Array.from({ length: BACKUP_CODE_COUNT }, newBackupCode);
    await this.db.transaction(async (tx) => {
      await tx.backupCode.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.backupCode.createMany({
        data: codes.map((c) => ({ userId, codeHash: hmacHex(this.backupKey, normalizeBackup(c)) })),
      });
    });
    return codes;
  }

  /** Verifies a login or step-up code. Throws mfaInvalid on any failure. Returns which factor was used. */
  async verifyLogin(
    userId: string,
    input: { code?: string; backupCode?: string },
  ): Promise<'totp' | 'backup'> {
    if (input.code) {
      const factor = await this.db.client.mfaFactor.findFirst({
        where: { userId, confirmedAt: { not: null }, revokedAt: null },
      });
      if (!factor) throw E.mfaInvalid();
      const step = this.matchStep(factor.secretCiphertext, input.code);
      if (step === null || !(await this.consumeStep(factor.id, step))) throw E.mfaInvalid();
      return 'totp';
    }
    if (input.backupCode) {
      const hash = hmacHex(this.backupKey, normalizeBackup(input.backupCode));
      const used = await this.db.client.backupCode.updateMany({
        where: { userId, codeHash: hash, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (used.count !== 1) throw E.mfaInvalid();
      return 'backup';
    }
    throw E.mfaInvalid();
  }

  async disable(userId: string): Promise<void> {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx.mfaFactor.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.backupCode.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
      await tx.user.update({ where: { id: userId }, data: { mfaEnabled: false } });
    });
  }
}
