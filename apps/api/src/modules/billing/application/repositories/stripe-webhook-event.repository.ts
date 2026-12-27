/**
 * StripeWebhookEventRepository — the idempotency ledger for Stripe webhooks.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This interface MUST NOT import from @prisma/client or PrismaService.
 * - Use cases/processors MUST inject it via STRIPE_WEBHOOK_EVENT_REPOSITORY.
 *
 * Stripe retries a webhook until it gets a 2xx, and may deliver the same event
 * more than once even after success, so every event id is recorded once it has
 * been applied and re-delivery is skipped.
 *
 * Not tenant-scoped: an event whose Stripe customer matches no local
 * subscription still gets recorded, with a null tenantId.
 */
export const STRIPE_WEBHOOK_EVENT_REPOSITORY = Symbol(
  "STRIPE_WEBHOOK_EVENT_REPOSITORY",
);

export interface RecordProcessedEventInput {
  stripeEventId: string;
  eventType: string;
  tenantId: string | null;
}

export interface StripeWebhookEventRepository {
  /** True when this Stripe event has already been applied. */
  existsByStripeEventId(stripeEventId: string): Promise<boolean>;

  /** Mark an event applied. Safe to call once per successful application. */
  recordProcessed(input: RecordProcessedEventInput): Promise<void>;
}
