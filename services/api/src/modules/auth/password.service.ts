import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import * as argon2 from 'argon2';
import { APP_CONFIG, type AppConfig } from '../../config';
import { randomToken } from '../../common';

/** Argon2id password hashing. Parameters come from the environment so they can be tuned per server. */
@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash = '';

  constructor(@Inject(APP_CONFIG) private readonly cfg: AppConfig) {}

  private options() {
    return {
      type: argon2.argon2id as 2, // 2 = Argon2id
      memoryCost: this.cfg.argon2.memoryCost,
      timeCost: this.cfg.argon2.timeCost,
      parallelism: this.cfg.argon2.parallelism,
    };
  }

  async onModuleInit(): Promise<void> {
    this.dummyHash = await argon2.hash(randomToken(16), this.options());
  }

  hash(plain: string): Promise<string> {
    return argon2.hash(plain, this.options());
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }

  /** Spends the same time as a real verification, so "unknown user" cannot be told apart by timing. */
  async dummyVerify(plain: string): Promise<void> {
    await this.verify(this.dummyHash, plain);
  }

  needsRehash(hash: string): boolean {
    return argon2.needsRehash(hash, this.options());
  }
}
