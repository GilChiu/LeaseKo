import {
  JobHandlerRegistry,
  JobMessage,
} from "../../../common/jobs/job-handler.registry";
import { BillingWebhookProcessor } from "./billing-webhook.processor";
import { PaymentGateway } from "../application/gateways/payment-gateway.gateway";
import { StripeWebhookEventRepository } from "../application/repositories/stripe-webhook-event.repository";
import { BillingWebhookJobData } from "../application/use-cases/receive-stripe-webhook.use-case";
import { UpsertSubscriptionFromStripeEventUseCase } from "../application/use-cases/upsert-subscription-from-stripe-event.use-case";
import { BILLING_JOBS } from "../../../common/jobs/job-names";

/**
 * Unit tests for BillingWebhookProcessor.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or Stripe SDK imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - Repository, gateway, and use case are mocked entirely.
 *
 * Idempotency is the headline invariant: Stripe delivers at least once and
 * the queue retries, so re-delivery must not corrupt subscription state.
 */

function job(
  data: BillingWebhookJobData,
): JobMessage<BillingWebhookJobData> {
  return {
    name: BILLING_JOBS.processWebhookEvent,
    data,
  };
}

const snapshot = {
  status: "ACTIVE" as const,
  planTier: "STARTER" as const,
  stripePriceId: "price_starter",
  currentPeriodStart: new Date("2026-08-01T00:00:00.000Z"),
  currentPeriodEnd: new Date("2026-09-01T00:00:00.000Z"),
  cancelAtPeriodEnd: false,
};

describe("BillingWebhookProcessor", () => {
  const mockEvents: StripeWebhookEventRepository = {
    existsByStripeEventId: jest.fn(),
    recordProcessed: jest.fn(),
  };

  const mockPayments: PaymentGateway = {
    createCheckoutSession: jest.fn(),
    constructWebhookEvent: jest.fn(),
    retrieveSubscription: jest.fn(),
  };

  const mockUpsert = {
    execute: jest.fn(),
  } as unknown as UpsertSubscriptionFromStripeEventUseCase;

  let processor: BillingWebhookProcessor;

  beforeEach(() => {
    jest.clearAllMocks();
    (mockEvents.existsByStripeEventId as jest.Mock).mockResolvedValue(false);
    (mockPayments.retrieveSubscription as jest.Mock).mockResolvedValue(snapshot);
    processor = new BillingWebhookProcessor(
      mockEvents,
      mockPayments,
      mockUpsert,
      new JobHandlerRegistry(),
    );
  });

  it("skips an event that has already been applied", async () => {
    (mockEvents.existsByStripeEventId as jest.Mock).mockResolvedValueOnce(true);

    await processor.process(
      job({
        tenantId: "tenant_A",
        event: {
          type: "checkout.session.completed",
          stripeEventId: "evt_1",
          tenantId: "tenant_A",
          stripeCustomerId: "cus_1",
          stripeSubscriptionId: "sub_stripe_1",
        },
      }),
    );

    expect(mockUpsert.execute).not.toHaveBeenCalled();
    expect(mockEvents.recordProcessed).not.toHaveBeenCalled();
  });

  it("enriches checkout.session.completed from the live subscription", async () => {
    await processor.process(
      job({
        tenantId: "tenant_A",
        event: {
          type: "checkout.session.completed",
          stripeEventId: "evt_1",
          tenantId: "tenant_A",
          stripeCustomerId: "cus_1",
          stripeSubscriptionId: "sub_stripe_1",
        },
      }),
    );

    expect(mockPayments.retrieveSubscription).toHaveBeenCalledWith(
      "sub_stripe_1",
    );
    expect(mockUpsert.execute).toHaveBeenCalledWith({
      tenantId: "tenant_A",
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: "sub_stripe_1",
      ...snapshot,
    });
  });

  it("ignores a completed checkout that created no subscription", async () => {
    await processor.process(
      job({
        tenantId: "tenant_A",
        event: {
          type: "checkout.session.completed",
          stripeEventId: "evt_1",
          tenantId: "tenant_A",
          stripeCustomerId: "cus_1",
          stripeSubscriptionId: null,
        },
      }),
    );

    expect(mockPayments.retrieveSubscription).not.toHaveBeenCalled();
    expect(mockUpsert.execute).not.toHaveBeenCalled();
  });

  it("applies a subscription update without an extra Stripe round-trip", async () => {
    await processor.process(
      job({
        tenantId: "tenant_A",
        event: {
          type: "customer.subscription.updated",
          stripeEventId: "evt_2",
          stripeCustomerId: "cus_1",
          stripeSubscriptionId: "sub_stripe_1",
          status: "PAST_DUE",
          planTier: "GROWTH",
          stripePriceId: "price_growth",
          currentPeriodStart: snapshot.currentPeriodStart,
          currentPeriodEnd: snapshot.currentPeriodEnd,
          cancelAtPeriodEnd: false,
        },
      }),
    );

    expect(mockPayments.retrieveSubscription).not.toHaveBeenCalled();
    expect(mockUpsert.execute).toHaveBeenCalledWith(
      expect.objectContaining({ status: "PAST_DUE", planTier: "GROWTH" }),
    );
  });

  it("records a deletion as CANCELED on the FREE tier", async () => {
    const canceledAt = new Date("2026-08-15T00:00:00.000Z");

    await processor.process(
      job({
        tenantId: "tenant_A",
        event: {
          type: "customer.subscription.deleted",
          stripeEventId: "evt_3",
          stripeCustomerId: "cus_1",
          stripeSubscriptionId: "sub_stripe_1",
          canceledAt,
        },
      }),
    );

    expect(mockUpsert.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "CANCELED",
        planTier: "FREE",
        canceledAt,
      }),
    );
  });

  it("records the event in the ledger after applying it", async () => {
    await processor.process(
      job({
        tenantId: "tenant_A",
        event: {
          type: "customer.subscription.updated",
          stripeEventId: "evt_2",
          stripeCustomerId: "cus_1",
          stripeSubscriptionId: "sub_stripe_1",
          ...snapshot,
        },
      }),
    );

    expect(mockEvents.recordProcessed).toHaveBeenCalledWith({
      stripeEventId: "evt_2",
      eventType: "customer.subscription.updated",
      tenantId: "tenant_A",
    });
  });

  // A failed write must not be marked processed, or the retry would skip it.
  it("does not record the event when applying it fails", async () => {
    const upsertError = new Error("DB connection failed");
    (mockUpsert.execute as jest.Mock).mockRejectedValueOnce(upsertError);

    await expect(
      processor.process(
        job({
          tenantId: "tenant_A",
          event: {
            type: "customer.subscription.updated",
            stripeEventId: "evt_2",
            stripeCustomerId: "cus_1",
            stripeSubscriptionId: "sub_stripe_1",
            ...snapshot,
          },
        }),
      ),
    ).rejects.toBe(upsertError);

    expect(mockEvents.recordProcessed).not.toHaveBeenCalled();
  });

  it("ignores a job name it does not own", async () => {
    const foreign = {
      name: "some-other-job",
      data: {
        tenantId: "tenant_A",
        event: {
          type: "customer.subscription.updated",
          stripeEventId: "evt_2",
          stripeCustomerId: "cus_1",
          stripeSubscriptionId: "sub_stripe_1",
          ...snapshot,
        },
      },
    } as unknown as JobMessage<BillingWebhookJobData>;

    await processor.process(foreign);

    expect(mockEvents.existsByStripeEventId).not.toHaveBeenCalled();
    expect(mockUpsert.execute).not.toHaveBeenCalled();
  });
});
