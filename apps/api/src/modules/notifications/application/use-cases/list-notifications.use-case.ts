import { Inject, Injectable } from '@nestjs/common';
import {
  NOTIFICATION_REPOSITORY,
  NotificationRepository,
} from '../repositories/notification.repository';
import { NotificationType } from '../../domain/entities/notification.entity';
import { PagedNotifications } from '../types/notification-repository.types';

export interface ListNotificationsUseCaseInput {
  tenantId: string;
  page: number;
  limit: number;
  type?: NotificationType;
}

@Injectable()
export class ListNotificationsUseCase {
  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notifications: NotificationRepository,
  ) {}

  async execute(
    input: ListNotificationsUseCaseInput,
  ): Promise<PagedNotifications> {
    return this.notifications.findPagedByTenant(input.tenantId, {
      page: input.page,
      limit: input.limit,
      type: input.type,
    });
  }
}
