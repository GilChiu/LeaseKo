import { BadRequestException, NotFoundException } from "@nestjs/common";
import { CreateCheckoutSessionUseCase } from "./create-checkout-session.use-case";
import { TenantRepository } from "../../../tenants/application/repositories/tenant.repository";
import { PaymentGateway } from "../gateways/payment-gateway.gateway";

/**
 * Unit tests for CreateCheckoutSessionUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or Stripe SDK imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - Repository and payment gateway are mocked entirely.
 */

const tenant = {
  id: "tenant_A",
  clerkOrgId: "org_2abc",
  name: "Ayala Corporation",
  createdAt: new Date("2026-05-01T00:00:00.000Z"),
  updatedAt: new Date("2026-05-01T00:00:00.000Z"),
};

describe("CreateCheckoutSessionUseCase", () => {
  const mockTenants: TenantRepository = {
    findById: jest.fn(),
    findByClerkOrgId: jest.fn(),
    create: jest.fn(),
    updateName: jest.fn(),
  };

  const mockPayments: PaymentGateway = {
    createCheckoutSession: jest.fn(),
    constructWebhookEvent: jest.fn(),
    retrieveSubscription: jest.fn(),
  };

  let useCase: CreateCheckoutSessionUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    (mockTenants.findById as jest.Mock).mockResolvedValue(tenant);
    (mockPayments.createCheckoutSession as jest.Mock).mockResolvedValue({
      id: "cs_test_1",
      url: "https://checkout.stripe.com/c/pay/cs_test_1",
    });
    useCase = new CreateCheckoutSessionUseCase(mockTenants, mockPayments);
  });

  it("returns the Checkout session created by the gateway", async () => {
    await expect(
      useCase.execute({ tenantId: "tenant_A", planTier: "STARTER" }),
    ).resolves.toEqual({
      id: "cs_test_1",
      url: "https://checkout.stripe.com/c/pay/cs_test_1",
    });
  });

  it("passes the caller's tenant and tier to the gateway", async () => {
    await useCase.execute({ tenantId: "tenant_A", planTier: "GROWTH" });

    expect(mockPayments.createCheckoutSession).toHaveBeenCalledWith({
      tenantId: "tenant_A",
      planTier: "GROWTH",
    });
  });

  // FREE is the no-subscription fallback, not a product — it has no price.
  it("rejects the FREE tier as non-purchasable", async () => {
    await expect(
      useCase.execute({ tenantId: "tenant_A", planTier: "FREE" }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPayments.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("rejects a non-purchasable tier before looking up the tenant", async () => {
    await expect(
      useCase.execute({ tenantId: "tenant_A", planTier: "FREE" }),
    ).rejects.toThrow(BadRequestException);
    expect(mockTenants.findById).not.toHaveBeenCalled();
  });

  it("throws NotFoundException when the organization does not exist", async () => {
    (mockTenants.findById as jest.Mock).mockResolvedValueOnce(null);

    await expect(
      useCase.execute({ tenantId: "tenant_missing", planTier: "STARTER" }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPayments.createCheckoutSession).not.toHaveBeenCalled();
  });

  it("propagates unexpected gateway errors without swallowing them", async () => {
    const gatewayError = new Error("Stripe unreachable");
    (mockPayments.createCheckoutSession as jest.Mock).mockRejectedValueOnce(
      gatewayError,
    );

    await expect(
      useCase.execute({ tenantId: "tenant_A", planTier: "STARTER" }),
    ).rejects.toBe(gatewayError);
  });
});
