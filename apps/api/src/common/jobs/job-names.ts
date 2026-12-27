/**
 * Queue and job names — shared by producers (use cases, via the JobQueue port)
 * and consumers (infrastructure processors). Transport-agnostic: these are
 * plain strings, not tied to BullMQ or any other queue implementation.
 */

/** Outbound notification jobs (Epic 26). */
export const NOTIFICATIONS_QUEUE = "notifications";

/** Applying verified Stripe webhook events (Epic 32). */
export const BILLING_QUEUE = "billing";

export type QueueName = typeof NOTIFICATIONS_QUEUE | typeof BILLING_QUEUE;

export const NOTIFICATION_JOBS = {
  invoiceReminder: "invoice-reminder",
  maintenanceUpdate: "maintenance-update",
  leaseExpiration: "lease-expiration",
} as const;

export const BILLING_JOBS = {
  processWebhookEvent: "process-webhook-event",
} as const;
