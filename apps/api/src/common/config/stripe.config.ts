import { registerAs } from "@nestjs/config";
import { PlanTier } from "../../modules/billing/domain/entities/plan.entity";

/** Plan tiers that can actually be purchased — FREE has no Stripe Price. */
export type PurchasablePlanTier = Exclude<PlanTier, "FREE">;

export interface StripeConfig {
  secretKey: string;
  webhookSecret: string;
  priceIds: Record<PurchasablePlanTier, string>;
}

export const stripeConfig = registerAs(
  "stripe",
  (): StripeConfig => ({
    secretKey: process.env.STRIPE_SECRET_KEY!,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
    priceIds: {
      STARTER: process.env.STRIPE_PRICE_STARTER!,
      GROWTH: process.env.STRIPE_PRICE_GROWTH!,
      PRO: process.env.STRIPE_PRICE_PRO!,
    },
  }),
);
