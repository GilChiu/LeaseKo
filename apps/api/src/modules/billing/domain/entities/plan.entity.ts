import { SubscriptionStatus } from "./subscription.entity";

/**
 * PlanTier — the subscription tier an organization is on.
 *
 * Mirrors the Prisma `PlanTier` enum as a string union so the domain,
 * application, and common layers never import from @prisma/client
 * (constitution rule: Prisma is infrastructure-only). Same approach as
 * `common/types/organization-role.type.ts`.
 */
export type PlanTier = "FREE" | "STARTER" | "GROWTH" | "PRO";

export const PLAN_TIERS: readonly PlanTier[] = [
  "FREE",
  "STARTER",
  "GROWTH",
  "PRO",
] as const;

/**
 * Tiers that can be bought through Checkout. FREE is the fallback for a tenant
 * that has never subscribed — it is never sold, so it has no Stripe Price ID.
 */
export const PURCHASABLE_PLAN_TIERS: readonly PlanTier[] = [
  "STARTER",
  "GROWTH",
  "PRO",
] as const;

export function isPurchasablePlanTier(value: string): boolean {
  return (PURCHASABLE_PLAN_TIERS as readonly string[]).includes(value);
}

/**
 * Statuses that still entitle a tenant to its paid tier's limits.
 * PAST_DUE is deliberately included as a grace period — a failed payment
 * should not instantly lock an organization out of creating records.
 */
export const ENTITLED_STATUSES: readonly SubscriptionStatus[] = [
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
] as const;

/** `null` means unlimited. */
export interface PlanLimits {
  maxProperties: number | null;
  maxUnits: number | null;
  maxUsers: number | null;
  maxStorageBytes: number | null;
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

/**
 * PLAN_LIMITS — per-tier resource caps enforced by SubscriptionLimitService.
 *
 * Ordinary configuration, not an architectural decision: adjust the numbers
 * here and nothing else changes. Limits gate the creation of NEW records only;
 * data already stored stays readable and editable if a plan becomes more
 * restrictive (Epic 32 acceptance criterion).
 */
export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  FREE: {
    maxProperties: 1,
    maxUnits: 5,
    maxUsers: 2,
    maxStorageBytes: 500 * MB,
  },
  STARTER: {
    maxProperties: 5,
    maxUnits: 50,
    maxUsers: 5,
    maxStorageBytes: 5 * GB,
  },
  GROWTH: {
    maxProperties: 20,
    maxUnits: 250,
    maxUsers: 15,
    maxStorageBytes: 25 * GB,
  },
  PRO: {
    maxProperties: null,
    maxUnits: null,
    maxUsers: 50,
    maxStorageBytes: 200 * GB,
  },
};
