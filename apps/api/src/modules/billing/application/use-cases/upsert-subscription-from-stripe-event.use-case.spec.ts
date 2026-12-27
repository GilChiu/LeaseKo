import { UpsertSubscriptionFromStripeEventUseCase } from "./upsert-subscription-from-stripe-event.use-case";
import { SubscriptionRepository } from "../repositories/subscription.repository";

/**
 * Unit tests for UpsertSubscriptionFromStripeEventUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or Stripe SDK imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - SubscriptionRepository is mocked entirely.
 */

describe("UpsertSubscriptionFromStripeEventUseCase", () => {
  const mockRepo: SubscriptionRepository = {
    findByTenantId: jest.fn(),
    findByStripeCustomerId: jest.fn(),
    upsertByTenantId: jest.fn(),
  };

  let useCase: UpsertSubscriptionFromStripeEventUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new UpsertSubscriptionFromStripeEventUseCase(mockRepo);
  });

  it("passes a full snapshot through to the repository", async () => {
    const periodStart = new Date("2026-08-01T00:00:00.000Z");
    const periodEnd = new Date("2026-09-01T00:00:00.000Z");

    await useCase.execute({
      tenantId: "tenant_A",
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: "sub_stripe_1",
      planTier: "GROWTH",
      status: "ACTIVE",
      stripePriceId: "price_growth",
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
    });

    expect(mockRepo.upsertByTenantId).toHaveBeenCalledWith({
      tenantId: "tenant_A",
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: "sub_stripe_1",
      planTier: "GROWTH",
      status: "ACTIVE",
      stripePriceId: "price_growth",
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
      canceledAt: null,
    });
  });

  // A cancellation event carries no period or price detail.
  it("defaults omitted optional fields rather than writing undefined", async () => {
    const canceledAt = new Date("2026-08-15T00:00:00.000Z");

    await useCase.execute({
      tenantId: "tenant_A",
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: "sub_stripe_1",
      planTier: "FREE",
      status: "CANCELED",
      cancelAtPeriodEnd: true,
      canceledAt,
    });

    expect(mockRepo.upsertByTenantId).toHaveBeenCalledWith({
      tenantId: "tenant_A",
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: "sub_stripe_1",
      planTier: "FREE",
      status: "CANCELED",
      stripePriceId: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: true,
      canceledAt,
    });
  });

  it("propagates repository errors without swallowing them", async () => {
    const repoError = new Error("DB connection failed");
    (mockRepo.upsertByTenantId as jest.Mock).mockRejectedValueOnce(repoError);

    await expect(
      useCase.execute({
        tenantId: "tenant_A",
        stripeCustomerId: "cus_1",
        stripeSubscriptionId: null,
        planTier: "STARTER",
        status: "ACTIVE",
      }),
    ).rejects.toBe(repoError);
  });
});
