import { ApiProperty } from '@nestjs/swagger';
import { NotificationResponseDto } from './notification-response.dto';
import { PagedNotifications } from '../../application/types/notification-repository.types';

export class PaginatedNotificationsResponseDto {
  @ApiProperty({ type: [NotificationResponseDto] })
  items!: NotificationResponseDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  static fromDomain(
    result: PagedNotifications,
    page: number,
    limit: number,
  ): PaginatedNotificationsResponseDto {
    const dto = new PaginatedNotificationsResponseDto();
    dto.items = result.items.map((n) => NotificationResponseDto.fromDomain(n));
    dto.total = result.total;
    dto.page = page;
    dto.limit = limit;
    return dto;
  }
}
