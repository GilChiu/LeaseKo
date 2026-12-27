import { ApiProperty } from "@nestjs/swagger";
import { IsIn } from "class-validator";
import {
  PURCHASABLE_PLAN_TIERS,
  PlanTier,
} from "../../domain/entities/plan.entity";

/**
 * CreateCheckoutSessionDto — validated request body for POST /billing/checkout.
 *
 * Security rules (NON-NEGOTIABLE):
 * - tenantId MUST NOT be present — the subscription is always created for the
 *   caller's own organization, resolved from the verified Clerk JWT context.
 * - No success/cancel URL is accepted from the client: the gateway derives both
 *   from FRONTEND_URL, so this endpoint cannot be used as an open redirect.
 */
export class CreateCheckoutSessionDto {
  @ApiProperty({
    enum: PURCHASABLE_PLAN_TIERS,
    example: "STARTER",
    description: "Plan tier to subscribe to. FREE cannot be purchased.",
  })
  @IsIn(PURCHASABLE_PLAN_TIERS as readonly string[])
  planTier!: PlanTier;
}
