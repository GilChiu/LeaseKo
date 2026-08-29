import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { NotificationType } from '../../domain/entities/notification.entity';

const NOTIFICATION_TYPE_VALUES: NotificationType[] = [
  'INVOICE_REMINDER',
  'MAINTENANCE_UPDATE',
  'LEASE_EXPIRATION',
];

export class ListNotificationsQueryDto {
  @ApiPropertyOptional({
    default: 1,
    minimum: 1,
    description: 'Page number (1-indexed)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    default: 20,
    minimum: 1,
    maximum: 100,
    description: 'Items per page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @ApiPropertyOptional({
    enum: NOTIFICATION_TYPE_VALUES,
    description: 'Filter by notification type',
  })
  @IsOptional()
  @IsIn(NOTIFICATION_TYPE_VALUES)
  type?: NotificationType;
}
