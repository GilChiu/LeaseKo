import { ForbiddenException } from "@nestjs/common";
import { SubscriptionLimitService } from "./subscription-limit.service";
import { SubscriptionRepository } from "../repositories/subscription.repository";
import { Subscription } from "../../domain/entities/subscription.entity";
import { PLAN_LIMITS } from "../../domain/entities/plan.entity";

/**
 * Unit tests for SubscriptionLimitService.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or Stripe SDK imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - SubscriptionRepository is mocked entirely.
 *
 * Behaviour covered:
 * - A tenant with no subscription falls back to FREE.
 * - PAST_DUE keeps paid limits (grace period); CANCELED/INCOMPLETE do not.
 * - A null limit means unlimited.
 * - The boundary is exclusive: usage may reach the limit, not exceed it.
 */

function subscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: "sub_1",
    tenantId: "tenant_A",
    stripeCustomerId: "cus_1",
    stripeSubscriptionId: "sub_stripe_1",
    planTier: "GROWTH",
    status: "ACTIVE",
    stripePriceId: "price_growth",
    currentPeriodStart: new Date("2026-08-01T00:00:00.000Z"),
    currentPeriodEnd: new Date("2026-09-01T00:00:00.000Z"),
    cancelAtPeriodEnd: false,
    canceledAt: null,
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("SubscriptionLimitService", () => {
  const mockRepo: SubscriptionRepository = {
    findByTenantId: jest.fn(),
    findByStripeCustomerId: jest.fn(),
    upsertByTenantId: jest.fn(),
  };

  let service: SubscriptionLimitService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SubscriptionLimitService(mockRepo);
  });

  describe("no subscription (FREE fallback)", () => {
    beforeEach(() => {
      (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(null);
    });

    it("allows creation below the FREE property limit", async () => {
      await expect(
        service.assertCanAddProperty("tenant_A", 0),
      ).resolves.toBeUndefined();
    });

    it("rejects creation at the FREE property limit", async () => {
      await expect(
        service.assertCanAddProperty("tenant_A", PLAN_LIMITS.FREE.maxProperties!),
      ).rejects.toThrow(ForbiddenException);
    });

    it("rejects an upload that would exceed FREE storage", async () => {
      await expect(
        service.assertCanUploadDocument(
          "tenant_A",
          PLAN_LIMITS.FREE.maxStorageBytes!,
          1,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it("allows an upload that exactly fills FREE storage", async () => {
      await expect(
        service.assertCanUploadDocument(
          "tenant_A",
          PLAN_LIMITS.FREE.maxStorageBytes! - 10,
          10,
        ),
      ).resolves.toBeUndefined();
    });
  });

  describe("entitlement by subscription status", () => {
    // A failed payment must not instantly lock an organization out.
    it("keeps paid limits while PAST_DUE", async () => {
      (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(
        subscription({ status: "PAST_DUE" }),
      );

      await expect(
        service.assertCanAddProperty("tenant_A", 10),
      ).resolves.toBeUndefined();
    });

    it("keeps paid limits while TRIALING", async () => {
      (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(
        subscription({ status: "TRIALING" }),
      );

      await expect(
        service.assertCanAddProperty("tenant_A", 10),
      ).resolves.toBeUndefined();
    });

    it("falls back to FREE limits once CANCELED", async () => {
      (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(
        subscription({ status: "CANCELED" }),
      );

      await expect(
        service.assertCanAddProperty("tenant_A", 10),
      ).rejects.toThrow(ForbiddenException);
    });

    it("falls back to FREE limits while INCOMPLETE", async () => {
      (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(
        subscription({ status: "INCOMPLETE" }),
      );

      await expect(
        service.assertCanAddProperty("tenant_A", 10),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("unlimited limits", () => {
    it("allows any count when the tier's limit is null", async () => {
      (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(
        subscription({ planTier: "PRO" }),
      );

      // PRO has no property cap.
      expect(PLAN_LIMITS.PRO.maxProperties).toBeNull();
      await expect(
        service.assertCanAddProperty("tenant_A", 100_000),
      ).resolves.toBeUndefined();
    });

    it("still enforces a capped resource on an otherwise unlimited tier", async () => {
      (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(
        subscription({ planTier: "PRO" }),
      );

      await expect(
        service.assertCanAddMember("tenant_A", PLAN_LIMITS.PRO.maxUsers!),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  it("reports the plan limit in the error, tagged PLAN_LIMIT_EXCEEDED", async () => {
    (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(null);

    await expect(
      service.assertCanAddUnit("tenant_A", PLAN_LIMITS.FREE.maxUnits!),
    ).rejects.toMatchObject({
      response: {
        code: "PLAN_LIMIT_EXCEEDED",
        message: expect.stringContaining(String(PLAN_LIMITS.FREE.maxUnits)),
      },
    });
  });

  it("scopes the subscription lookup to the given tenant", async () => {
    (mockRepo.findByTenantId as jest.Mock).mockResolvedValue(null);

    await service.assertCanAddProperty("tenant_A", 0);

    expect(mockRepo.findByTenantId).toHaveBeenCalledWith("tenant_A");
  });
});
