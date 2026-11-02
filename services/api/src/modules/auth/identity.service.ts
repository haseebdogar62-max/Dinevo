import { Injectable } from '@nestjs/common';
import { Prisma } from '@cafeos/database';
import { randomToken, sha256Hex } from '../../common';
import type { Tx } from '../../database';

/** Works on any plane's transaction client (identity or platform): only uses columns both may touch. */
export type IdentityDb = Pick<Tx, 'user' | 'passwordReset'>;

export type TokenPurpose = 'RESET' | 'INVITE';

@Injectable()
export class IdentityService {
  /** Finds a user by email or creates a PENDING one (no password yet). Returns whether it was created. */
  async ensureUser(
    db: IdentityDb,
    input: { email: string; displayName: string; locale?: 'en' | 'ur' },
  ): Promise<{ userId: string; isNew: boolean; status: string }> {
    const find = () =>
      db.user.findFirst({
        where: { email: input.email, deletedAt: null },
        select: { id: true, status: true },
      });
    const existing = await find();
    if (existing) return { userId: existing.id, isNew: false, status: existing.status };
    try {
      const created = await db.user.create({
        data: {
          email: input.email,
          displayName: input.displayName,
          locale: input.locale ?? 'en',
          status: 'PENDING',
        },
        select: { id: true, status: true },
      });
      return { userId: created.id, isNew: true, status: created.status };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const again = await find();
        if (again) return { userId: again.id, isNew: false, status: again.status };
      }
      throw err;
    }
  }

  /** Creates a single-use token. Only its SHA-256 hash is stored; the raw token goes to the user by mail. */
  async issueToken(
    db: IdentityDb,
    userId: string,
    purpose: TokenPurpose,
    ttlMs: number,
    ip?: string | null,
  ): Promise<string> {
    const raw = randomToken();
    await db.passwordReset.createMany({
      data: [
        {
          userId,
          tokenHash: sha256Hex(raw),
          purpose,
          expiresAt: new Date(Date.now() + ttlMs),
          requestedIp: ip ?? null,
        },
      ],
    });
    return raw;
  }
}
