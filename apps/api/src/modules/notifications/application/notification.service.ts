import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  EMAIL_SERVICE,
  EmailService,
} from '../../email/application/email.service';
import {
  NOTIFICATION_REPOSITORY,
  NotificationRepository,
} from './repositories/notification.repository';
import {
  Notification,
  NotificationType,
} from '../domain/entities/notification.entity';

export interface SendNotificationInput {
  tenantId: string;
  tenantContactId: string | null;
  type: NotificationType;
  recipientEmail: string;
  subject: string;
  body: string;
  relatedType: string | null;
  relatedId: string | null;
}

/**
 * NotificationService — the single path for emitting a notification. It records
 * a PENDING history row, attempts delivery via the EmailService port, then marks
 * the row SENT or FAILED. Used by the queue processor.
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notifications: NotificationRepository,
    @Inject(EMAIL_SERVICE)
    private readonly email: EmailService,
  ) {}

  async send(input: SendNotificationInput): Promise<Notification> {
    const notification = await this.notifications.create({
      tenantId: input.tenantId,
      tenantContactId: input.tenantContactId,
      type: input.type,
      recipientEmail: input.recipientEmail,
      subject: input.subject,
      body: input.body,
      relatedType: input.relatedType,
      relatedId: input.relatedId,
    });

    try {
      await this.email.send({
        to: input.recipientEmail,
        subject: input.subject,
        body: input.body,
      });
      return (await this.notifications.markSent(notification.id)) ?? notification;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      this.logger.error(
        `Failed to send notification ${notification.id}: ${message}`,
      );
      return (
        (await this.notifications.markFailed(notification.id, message)) ??
        notification
      );
    }
  }
}
