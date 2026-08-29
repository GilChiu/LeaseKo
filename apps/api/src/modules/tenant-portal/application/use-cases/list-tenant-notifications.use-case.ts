import { Inject, Injectable } from '@nestjs/common';
import {
  NOTIFICATION_REPOSITORY,
  NotificationRepository,
} from '../../../notifications/application/repositories/notification.repository';
import { PagedNotifications } from '../../../notifications/application/types/notification-repository.types';

export interface ListTenantNotificationsUseCaseInput {
  tenantId: string;
  tenantContactId: string;
  page: number;
  limit: number;
}

/**
 * ListTenantNotificationsUseCase (US 26.2 — notification history) — the renter's
 * own notification history, scoped to their tenantContactId.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - tenantId AND tenantContactId come from verified request context only.
 */
@Injectable()
export class ListTenantNotificationsUseCase {
  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notifications: NotificationRepository,
  ) {}

  async execute(
    input: ListTenantNotificationsUseCaseInput,
  ): Promise<PagedNotifications> {
    return this.notifications.findPagedByTenantContact(
      input.tenantId,
      input.tenantContactId,
      { page: input.page, limit: input.limit },
    );
  }
}
