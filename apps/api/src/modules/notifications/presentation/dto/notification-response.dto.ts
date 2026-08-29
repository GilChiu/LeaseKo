import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Notification,
  NotificationStatus,
  NotificationType,
} from '../../domain/entities/notification.entity';

export class NotificationResponseDto {
  @ApiProperty({ example: 'uuid-v4-here' })
  id!: string;

  @ApiProperty({
    enum: ['INVOICE_REMINDER', 'MAINTENANCE_UPDATE', 'LEASE_EXPIRATION'],
  })
  type!: NotificationType;

  @ApiProperty({ enum: ['PENDING', 'SENT', 'FAILED'] })
  status!: NotificationStatus;

  @ApiProperty({ example: 'renter@example.com' })
  recipientEmail!: string;

  @ApiProperty({ example: 'Reminder: invoice INV-202607-A3K9 is due' })
  subject!: string;

  @ApiProperty({ example: 'Your invoice ... is due on 2026-07-01.' })
  body!: string;

  @ApiPropertyOptional({ example: 'invoice', nullable: true })
  relatedType!: string | null;

  @ApiPropertyOptional({ example: 'uuid-of-invoice', nullable: true })
  relatedId!: string | null;

  @ApiPropertyOptional({ example: '2026-07-01T08:00:00.000Z', nullable: true })
  sentAt!: Date | null;

  @ApiProperty({ example: '2026-07-01T08:00:00.000Z' })
  createdAt!: Date;

  static fromDomain(notification: Notification): NotificationResponseDto {
    const dto = new NotificationResponseDto();
    dto.id = notification.id;
    dto.type = notification.type;
    dto.status = notification.status;
    dto.recipientEmail = notification.recipientEmail;
    dto.subject = notification.subject;
    dto.body = notification.body;
    dto.relatedType = notification.relatedType;
    dto.relatedId = notification.relatedId;
    dto.sentAt = notification.sentAt;
    dto.createdAt = notification.createdAt;
    return dto;
  }
}
