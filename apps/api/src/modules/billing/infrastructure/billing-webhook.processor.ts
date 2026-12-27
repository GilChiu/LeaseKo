import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  JobHandler,
  JobHandlerRegistry,
  JobMessage,
} from "../../../common/jobs/job-handler.registry";
import {
  BILLING_JOBS,
  BILLING_QUEUE,
} from "../../../common/jobs/job-names";
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from "../application/gateways/payment-gateway.gateway";
import {
  STRIPE_WEBHOOK_EVENT_REPOSITORY,
  StripeWebhookEventRepository,
} from "../application/repositories/stripe-webhook-event.repository";
import { BillingWebhookJobData } from "../application/use-cases/receive-stripe-webhook.use-case";
import { UpsertSubscriptionFromStripeEventUseCase } from "../application/use-cases/upsert-subscription-from-stripe-event.use-case";

/**
 * BillingWebhookProcessor — consumes the `billing` queue, applying verified
 * Stripe events to the local Subscription row.
 *
 * Idempotency (constitution): every event id is checked against the ledger
 * before any write, so Stripe's at-least-once delivery and queue retries can
 * both re-deliver an event without corrupting subscription state.
 *
 * The signature was already verified before enqueueing — this worker never sees
 * an unverified payload.
 */
@Injectable()
export class BillingWebhookProcessor implements JobHandler, OnModuleInit {
  private readonly logger = new Logger(BillingWebhookProcessor.name);

  constructor(
    @Inject(STRIPE_WEBHOOK_EVENT_REPOSITORY)
    private readonly events: StripeWebhookEventRepository,
    @Inject(PAYMENT_GATEWAY)
    private readonly payments: PaymentGateway,
    private readonly upsertSubscription: UpsertSubscriptionFromStripeEventUseCase,
    private readonly registry: JobHandlerRegistry,
  ) {}

  onModuleInit(): void {
    this.registry.register(BILLING_QUEUE, this);
  }

  async process(job: JobMessage): Promise<void> {
    if (job.name !== BILLING_JOBS.processWebhookEvent) {
      return;
    }

    const { tenantId, event } = job.data as BillingWebhookJobData;

    if (await this.events.existsByStripeEventId(event.stripeEventId)) {
      this.logger.debug(
        `Stripe event ${event.stripeEventId} already applied; skipping.`,
      );
      return;
    }

    switch (event.type) {
      case "checkout.session.completed": {
        if (!event.stripeSubscriptionId) {
          // A completed one-off/non-subscription checkout — nothing to mirror.
          break;
        }
        // The session payload has no period or price detail, so fetch the real
        // subscription. Done here rather than in the request path: the HTTP 200
        // must not wait on an extra Stripe round-trip.
        const snapshot = await this.payments.retrieveSubscription(
          event.stripeSubscriptionId,
        );
        await this.upsertSubscription.execute({
          tenantId,
          stripeCustomerId: event.stripeCustomerId,
          stripeSubscriptionId: event.stripeSubscriptionId,
          ...snapshot,
        });
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
        await this.upsertSubscription.execute({
          tenantId,
          stripeCustomerId: event.stripeCustomerId,
          stripeSubscriptionId: event.stripeSubscriptionId,
          planTier: event.planTier,
          status: event.status,
          stripePriceId: event.stripePriceId,
          currentPeriodStart: event.currentPeriodStart,
          currentPeriodEnd: event.currentPeriodEnd,
          cancelAtPeriodEnd: event.cancelAtPeriodEnd,
        });
        break;

      case "customer.subscription.deleted":
        // Stripe has ended the subscription; drop the tenant back to FREE
        // limits by recording a terminal CANCELED state.
        await this.upsertSubscription.execute({
          tenantId,
          stripeCustomerId: event.stripeCustomerId,
          stripeSubscriptionId: event.stripeSubscriptionId,
          planTier: "FREE",
          status: "CANCELED",
          cancelAtPeriodEnd: true,
          canceledAt: event.canceledAt,
        });
        break;

      default:
        return;
    }

    await this.events.recordProcessed({
      stripeEventId: event.stripeEventId,
      eventType: event.type,
      tenantId,
    });
  }
}
