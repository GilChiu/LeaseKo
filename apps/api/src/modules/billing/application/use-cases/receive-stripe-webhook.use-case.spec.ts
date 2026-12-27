import { BadRequestException } from "@nestjs/common";
import { ReceiveStripeWebhookUseCase } from "./receive-stripe-webhook.use-case";
import {
  NormalizedStripeEvent,
  PaymentGateway,
} from "../gateways/payment-gateway.gateway";
import { SubscriptionRepository } from "../repositories/subscription.repository";
import { Subscription } from "../../domain/entities/subscription.entity";
import { BILLING_JOBS, BILLING_QUEUE } from "../../../../common/jobs/job-names";
import { JobQueue } from "../../../../common/jobs/job-queue.port";

/**
 * Unit tests for ReceiveStripeWebhookUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or Stripe SDK imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - Gateway, repository, and queue are mocked entirely.
 *
 * Security invariants covered:
 * - A bad signature is a 400, never an unhandled 500 (which Stripe would retry
 *   forever against a payload that can never become valid).
 * - tenantId comes from Stripe's verified payload or a known customer — never
 *   from the request itself.
 * - Events we choose not to act on are acknowledged, not errored.
 */

const RAW_BODY = Buffer.from('{"id":"evt_1"}');
const SIGNATURE = "t=1,v1=abc";

function existingSubscription(): Subscription {
  return {
    id: "sub_1",
    tenantId: "tenant_A",
    stripeCustomerId: "cus_1",
    stripeSubscriptionId: "sub_stripe_1",
    planTier: "STARTER",
    status: "ACTIVE",
    stripePriceId: "price_starter",
    currentPeriodStart: new Date("2026-08-01T00:00:00.000Z"),
    currentPeriodEnd: new Date("2026-09-01T00:00:00.000Z"),
    cancelAtPeriodEnd: false,
    canceledAt: null,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-01T00:00:00.000Z"),
  };
}

const checkoutCompleted: NormalizedStripeEvent = {
  type: "checkout.session.completed",
  stripeEventId: "evt_checkout_1",
  tenantId: "tenant_A",
  stripeCustomerId: "cus_1",
  stripeSubscriptionId: "sub_stripe_1",
};

const subscriptionUpdated: NormalizedStripeEvent = {
  type: "customer.subscription.updated",
  stripeEventId: "evt_sub_1",
  stripeCustomerId: "cus_1",
  stripeSubscriptionId: "sub_stripe_1",
  status: "ACTIVE",
  planTier: "GROWTH",
  stripePriceId: "price_growth",
  currentPeriodStart: new Date("2026-08-01T00:00:00.000Z"),
  currentPeriodEnd: new Date("2026-09-01T00:00:00.000Z"),
  cancelAtPeriodEnd: false,
};

describe("ReceiveStripeWebhookUseCase", () => {
  const mockPayments: PaymentGateway = {
    createCheckoutSession: jest.fn(),
    constructWebhookEvent: jest.fn(),
    retrieveSubscription: jest.fn(),
  };

  const mockSubscriptions: SubscriptionRepository = {
    findByTenantId: jest.fn(),
    findByStripeCustomerId: jest.fn(),
    upsertByTenantId: jest.fn(),
  };

  const mockJobs: JobQueue = { enqueue: jest.fn() };

  let useCase: ReceiveStripeWebhookUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new ReceiveStripeWebhookUseCase(
      mockPayments,
      mockSubscriptions,
      mockJobs,
    );
  });

  describe("signature verification", () => {
    it("throws BadRequestException when the gateway rejects the signature", async () => {
      (mockPayments.constructWebhookEvent as jest.Mock).mockImplementationOnce(
        () => {
          throw new Error("No signatures found matching the expected signature");
        },
      );

      await expect(useCase.execute(RAW_BODY, SIGNATURE)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockJobs.enqueue).not.toHaveBeenCalled();
    });

    it("tags the rejection INVALID_WEBHOOK_SIGNATURE without echoing provider detail", async () => {
      (mockPayments.constructWebhookEvent as jest.Mock).mockImplementationOnce(
        () => {
          throw new Error("secret leaked in provider message");
        },
      );

      await expect(useCase.execute(RAW_BODY, SIGNATURE)).rejects.toMatchObject({
        response: {
          code: "INVALID_WEBHOOK_SIGNATURE",
          message: "Invalid Stripe webhook signature.",
        },
      });
    });

    it("rejects a request with no raw body", async () => {
      await expect(useCase.execute(undefined, SIGNATURE)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockPayments.constructWebhookEvent).not.toHaveBeenCalled();
    });

    it("rejects a request with no signature header", async () => {
      await expect(useCase.execute(RAW_BODY, "")).rejects.toThrow(
        BadRequestException,
      );
      expect(mockPayments.constructWebhookEvent).not.toHaveBeenCalled();
    });
  });

  describe("tenant resolution", () => {
    // client_reference_id is set when we create the session, so the very first
    // event resolves without any local record existing yet.
    it("uses client_reference_id for checkout.session.completed, with no lookup", async () => {
      (mockPayments.constructWebhookEvent as jest.Mock).mockReturnValueOnce(
        checkoutCompleted,
      );

      await useCase.execute(RAW_BODY, SIGNATURE);

      expect(mockSubscriptions.findByStripeCustomerId).not.toHaveBeenCalled();
      expect(mockJobs.enqueue).toHaveBeenCalledWith(
        BILLING_QUEUE,
        BILLING_JOBS.processWebhookEvent,
        { tenantId: "tenant_A", event: checkoutCompleted },
        { dedupeKey: "evt_checkout_1" },
      );
    });

    it("resolves subscription events via the Stripe customer id", async () => {
      (mockPayments.constructWebhookEvent as jest.Mock).mockReturnValueOnce(
        subscriptionUpdated,
      );
      (mockSubscriptions.findByStripeCustomerId as jest.Mock).mockResolvedValueOnce(
        existingSubscription(),
      );

      await useCase.execute(RAW_BODY, SIGNATURE);

      expect(mockSubscriptions.findByStripeCustomerId).toHaveBeenCalledWith(
        "cus_1",
      );
      expect(mockJobs.enqueue).toHaveBeenCalledWith(
        BILLING_QUEUE,
        BILLING_JOBS.processWebhookEvent,
        { tenantId: "tenant_A", event: subscriptionUpdated },
        { dedupeKey: "evt_sub_1" },
      );
    });

    // Returning an error here would make Stripe retry an event we will never act
    // on, so it is acknowledged instead.
    it("acknowledges without enqueueing when the customer is unknown", async () => {
      (mockPayments.constructWebhookEvent as jest.Mock).mockReturnValueOnce(
        subscriptionUpdated,
      );
      (mockSubscriptions.findByStripeCustomerId as jest.Mock).mockResolvedValueOnce(
        null,
      );

      await expect(
        useCase.execute(RAW_BODY, SIGNATURE),
      ).resolves.toBeUndefined();
      expect(mockJobs.enqueue).not.toHaveBeenCalled();
    });

    it("falls back to a customer lookup when checkout carries no tenant", async () => {
      (mockPayments.constructWebhookEvent as jest.Mock).mockReturnValueOnce({
        ...checkoutCompleted,
        tenantId: null,
      });
      (mockSubscriptions.findByStripeCustomerId as jest.Mock).mockResolvedValueOnce(
        existingSubscription(),
      );

      await useCase.execute(RAW_BODY, SIGNATURE);

      expect(mockSubscriptions.findByStripeCustomerId).toHaveBeenCalledWith(
        "cus_1",
      );
      expect(mockJobs.enqueue).toHaveBeenCalledTimes(1);
    });
  });

  it("acknowledges an unhandled event type without enqueueing", async () => {
    (mockPayments.constructWebhookEvent as jest.Mock).mockReturnValueOnce({
      type: "unhandled",
      stripeEventId: "evt_other",
      rawType: "invoice.paid",
    } satisfies NormalizedStripeEvent);

    await expect(useCase.execute(RAW_BODY, SIGNATURE)).resolves.toBeUndefined();
    expect(mockJobs.enqueue).not.toHaveBeenCalled();
    expect(mockSubscriptions.findByStripeCustomerId).not.toHaveBeenCalled();
  });
});
