import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailService, SendEmailInput } from '../application/email.service';
import type { EmailConfig } from '../../../common/config/email.config';

/**
 * LogEmailService — the default "log" driver. It records the email via the Nest
 * logger instead of sending it, so notification flows work in dev/CI without
 * SMTP credentials. Swap for a real driver by changing EMAIL_DRIVER + the
 * EMAIL_SERVICE provider.
 */
@Injectable()
export class LogEmailService implements EmailService {
  private readonly logger = new Logger(LogEmailService.name);
  private readonly from: string;

  constructor(config: ConfigService) {
    const { from } = config.getOrThrow<EmailConfig>('email');
    this.from = from;
  }

  async send(input: SendEmailInput): Promise<void> {
    this.logger.log(
      `[email:log] from=${this.from} to=${input.to} subject="${input.subject}"`,
    );
    return Promise.resolve();
  }
}
