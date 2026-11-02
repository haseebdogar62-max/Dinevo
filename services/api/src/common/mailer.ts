import { Global, Injectable, Logger, Module } from '@nestjs/common';

export type MailTemplate = 'password_reset' | 'invite' | 'already_registered' | 'suspicious_login';

export interface MailMessage {
  to: string;
  template: MailTemplate;
  data: Record<string, string>;
}

/** Outgoing mail port. Real SMTP/SMS providers are added in Phase 6; the API only depends on this class. */
export abstract class Mailer {
  abstract send(message: MailMessage): Promise<void>;
}

/**
 * Development and test transport: nothing leaves the machine. Messages are kept in memory so tests can read
 * the token a user would receive by email. Outside tests only a redacted line is logged.
 */
@Injectable()
export class LogMailer extends Mailer {
  private readonly logger = new Logger('Mailer');
  readonly outbox: MailMessage[] = [];

  async send(message: MailMessage): Promise<void> {
    this.outbox.push(message);
    if (this.outbox.length > 500) this.outbox.shift();
    this.logger.log(
      `mail "${message.template}" queued for ${message.to.replace(/(^.).*(@.*$)/, '$1***$2')}`,
    );
  }

  latest(to: string, template: MailTemplate): MailMessage | undefined {
    for (let i = this.outbox.length - 1; i >= 0; i--) {
      const m = this.outbox[i];
      if (m && m.to === to && m.template === template) return m;
    }
    return undefined;
  }
}

@Global()
@Module({
  providers: [LogMailer, { provide: Mailer, useExisting: LogMailer }],
  exports: [Mailer, LogMailer],
})
export class MailerModule {}
