import { Inject, Injectable } from "@nestjs/common";
import {
  SUBSCRIPTION_REPOSITORY,
  SubscriptionRepository,
} from "../repositories/subscription.repository";
import { PlanTier } from "../../domain/entities/plan.entity";
import {
  Subscription,
  SubscriptionStatus,
} from "../../domain/entities/subscription.entity";

export interface UpsertSubscriptionFromStripeEventInput {
  tenantId: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string | null;
  planTier: PlanTier;
  status: SubscriptionStatus;
  stripePriceId?: string | null;
  currentPeriodStart?: Date | null;
  currentPeriodEnd?: Date | null;
  cancelAtPeriodEnd?: boolean;
  canceledAt?: Date | null;
}

/**
 * UpsertSubscriptionFromStripeEventUseCase — mirrors verified Stripe state onto
 * the local Subscription row.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService, @prisma/client, or the Stripe SDK.
 *
 * Stripe is the billing source of truth, so this overwrites local values rather
 * than merging: the caller always passes a full snapshot taken from a verified
 * webhook event. Called only from BillingWebhookProcessor, which guards
 * idempotency before invoking it.
 */
@Injectable()
export class UpsertSubscriptionFromStripeEventUseCase {
  constructor(
    @Inject(SUBSCRIPTION_REPOSITORY)
    private readonly subscriptions: SubscriptionRepository,
  ) {}

  async execute(
    input: UpsertSubscriptionFromStripeEventInput,
  ): Promise<Subscription> {
    return this.subscriptions.upsertByTenantId({
      tenantId: input.tenantId,
      stripeCustomerId: input.stripeCustomerId,
      stripeSubscriptionId: input.stripeSubscriptionId,
      planTier: input.planTier,
      status: input.status,
      stripePriceId: input.stripePriceId ?? null,
      currentPeriodStart: input.currentPeriodStart ?? null,
      currentPeriodEnd: input.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: input.cancelAtPeriodEnd ?? false,
      canceledAt: input.canceledAt ?? null,
    });
  }
}
