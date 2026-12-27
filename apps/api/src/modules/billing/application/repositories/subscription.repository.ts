import { PlanTier } from "../../domain/entities/plan.entity";
import {
  Subscription,
  SubscriptionStatus,
} from "../../domain/entities/subscription.entity";

/**
 * SubscriptionRepository — application-layer interface for Subscription data access.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This interface MUST NOT import from @prisma/client or PrismaService.
 * - Use cases MUST inject this interface via SUBSCRIPTION_REPOSITORY.
 *
 * A tenant has at most one subscription (Subscription.tenantId is unique), so
 * upserts key off tenantId rather than a surrogate id. findByStripeCustomerId
 * is the reverse lookup the webhook needs: customer.subscription.* events carry
 * only Stripe identifiers, never our tenantId.
 */
export const SUBSCRIPTION_REPOSITORY = Symbol("SUBSCRIPTION_REPOSITORY");

export interface UpsertSubscriptionInput {
  tenantId: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string | null;
  planTier: PlanTier;
  status: SubscriptionStatus;
  stripePriceId: string | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: Date | null;
}

export interface SubscriptionRepository {
  /**
   * Find a tenant's subscription. Returns null when the tenant has never
   * checked out — callers treat that as the FREE tier, never as an error.
   */
  findByTenantId(tenantId: string): Promise<Subscription | null>;

  /**
   * Resolve a subscription from the Stripe customer id, so a webhook can find
   * the owning tenant. Returns null for a customer we have no record of.
   */
  findByStripeCustomerId(
    stripeCustomerId: string,
  ): Promise<Subscription | null>;

  /**
   * Create or update the tenant's subscription from verified Stripe state.
   * Stripe is the source of truth, so this overwrites local values wholesale.
   */
  upsertByTenantId(input: UpsertSubscriptionInput): Promise<Subscription>;
}
