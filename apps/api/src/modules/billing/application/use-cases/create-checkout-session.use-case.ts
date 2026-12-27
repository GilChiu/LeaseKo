import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  TENANT_REPOSITORY,
  TenantRepository,
} from "../../../tenants/application/repositories/tenant.repository";
import {
  CreatedCheckoutSession,
  PAYMENT_GATEWAY,
  PaymentGateway,
} from "../gateways/payment-gateway.gateway";
import {
  isPurchasablePlanTier,
  PlanTier,
} from "../../domain/entities/plan.entity";

/**
 * CreateCheckoutSessionUseCase — starts a hosted Stripe Checkout session so an
 * organization owner can subscribe to a paid plan.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService, @prisma/client, or the Stripe SDK.
 * - tenantId MUST come from verified request context (supplied by controller).
 *
 * Nothing is persisted here: no Stripe Customer and no Subscription row are
 * created up front. Stripe creates the Customer during checkout, and the
 * checkout.session.completed webhook writes the first Subscription row — so an
 * abandoned checkout leaves no orphaned local state.
 */
@Injectable()
export class CreateCheckoutSessionUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenants: TenantRepository,
    @Inject(PAYMENT_GATEWAY)
    private readonly payments: PaymentGateway,
  ) {}

  async execute(input: {
    tenantId: string;
    planTier: PlanTier;
  }): Promise<CreatedCheckoutSession> {
    // The FREE tier is a fallback, not a product — it has no Stripe price.
    if (!isPurchasablePlanTier(input.planTier)) {
      throw new BadRequestException(
        `Plan tier ${input.planTier} cannot be purchased.`,
      );
    }

    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) {
      throw new NotFoundException("Organization not found.");
    }

    return this.payments.createCheckoutSession({
      tenantId: input.tenantId,
      planTier: input.planTier,
    });
  }
}
