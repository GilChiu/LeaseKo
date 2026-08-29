export type NotificationType =
  | 'INVOICE_REMINDER'
  | 'MAINTENANCE_UPDATE'
  | 'LEASE_EXPIRATION';

export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED';

export interface Notification {
  id: string;
  tenantId: string;
  tenantContactId: string | null;
  type: NotificationType;
  status: NotificationStatus;
  recipientEmail: string;
  subject: string;
  body: string;
  relatedType: string | null;
  relatedId: string | null;
  sentAt: Date | null;
  error: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
