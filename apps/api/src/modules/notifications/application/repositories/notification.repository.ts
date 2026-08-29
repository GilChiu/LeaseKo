import {
  Notification,
  NotificationType,
} from '../../domain/entities/notification.entity';
import {
  CreateNotificationInput,
  FindPagedByTenantContactOptions,
  FindPagedByTenantOptions,
  PagedNotifications,
} from '../types/notification-repository.types';

export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');

export interface NotificationRepository {
  create(input: CreateNotificationInput): Promise<Notification>;

  markSent(id: string): Promise<Notification | null>;

  markFailed(id: string, error: string): Promise<Notification | null>;

  findPagedByTenant(
    tenantId: string,
    options: FindPagedByTenantOptions,
  ): Promise<PagedNotifications>;

  findPagedByTenantContact(
    tenantId: string,
    tenantContactId: string,
    options: FindPagedByTenantContactOptions,
  ): Promise<PagedNotifications>;

  /**
   * Dedupe guard for scheduled reminders: has a notification of this type for
   * this related entity been created since `since`? (cross-tenant by id).
   */
  existsRecent(
    type: NotificationType,
    relatedId: string,
    since: Date,
  ): Promise<boolean>;
}
