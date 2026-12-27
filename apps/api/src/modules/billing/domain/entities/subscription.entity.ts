import { PlanTier } from "./plan.entity";

/**
 * SubscriptionStatus — mirrors the Prisma `SubscriptionStatus` enum as a string
 * union so domain/application layers never import from @prisma/client.
 * Values map from Stripe's own subscription statuses in the Stripe adapter.
 */
export type SubscriptionStatus =
  | "TRIALING"
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELED"
  | "INCOMPLETE";

export const SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = [
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
  "CANCELED",
  "INCOMPLETE",
] as const;

/**
 * Subscription — an organization's Stripe subscription, mirrored locally.
 *
 * Stripe remains the source of truth; this row exists so authorization and
 * plan-limit checks never need an outbound Stripe call. Absence of a row means
 * the tenant is on the FREE tier.
 */
export interface Subscription {
  id: string;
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
  createdAt: Date;
  updatedAt: Date;
}
