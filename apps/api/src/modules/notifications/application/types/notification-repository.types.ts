import {
  Notification,
  NotificationType,
} from '../../domain/entities/notification.entity';

export interface CreateNotificationInput {
  tenantId: string;
  tenantContactId: string | null;
  type: NotificationType;
  recipientEmail: string;
  subject: string;
  body: string;
  relatedType: string | null;
  relatedId: string | null;
}

export interface FindPagedByTenantOptions {
  page: number;
  limit: number;
  type?: NotificationType;
}

export interface FindPagedByTenantContactOptions {
  page: number;
  limit: number;
}

export interface PagedNotifications {
  items: Notification[];
  total: number;
}
