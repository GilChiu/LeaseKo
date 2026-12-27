import { PlanTier } from "../../domain/entities/plan.entity";
import { SubscriptionStatus } from "../../domain/entities/subscription.entity";

/**
 * PaymentGateway — port for the payment provider (Stripe).
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - Use cases depend on this port, never on the Stripe SDK directly.
 * - No Stripe SDK type may appear in these signatures — the adapter translates
 *   provider payloads into the plain DTOs below.
 * - The Stripe-backed implementation lives in infrastructure/gateways/.
 */
export const PAYMENT_GATEWAY = Symbol("PAYMENT_GATEWAY");

export interface CreateCheckoutSessionInput {
  /** Round-tripped through Stripe as client_reference_id, so the webhook can
   * identify the organization without a database lookup. */
  tenantId: string;
  planTier: PlanTier;
}

export interface CreatedCheckoutSession {
  id: string;
  url: string;
}

/** The subscription fields we mirror locally, normalized from Stripe. */
export interface StripeSubscriptionSnapshot {
  status: SubscriptionStatus;
  planTier: PlanTier;
  stripePriceId: string | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

/**
 * A verified Stripe event, reduced to the cases this system acts on.
 * Anything else normalizes to `unhandled` so the caller can acknowledge it
 * without branching on raw provider event names.
 */
export type NormalizedStripeEvent =
  | {
      type: "checkout.session.completed";
      stripeEventId: string;
      /** From client_reference_id — set when we started the session. */
      tenantId: string | null;
      stripeCustomerId: string;
      stripeSubscriptionId: string | null;
    }
  | ({
      type: "customer.subscription.created" | "customer.subscription.updated";
      stripeEventId: string;
      stripeCustomerId: string;
      stripeSubscriptionId: string;
    } & StripeSubscriptionSnapshot)
  | {
      type: "customer.subscription.deleted";
      stripeEventId: string;
      stripeCustomerId: string;
      stripeSubscriptionId: string;
      canceledAt: Date;
    }
  | { type: "unhandled"; stripeEventId: string; rawType: string };

export interface PaymentGateway {
  /** Start a hosted Checkout session for a purchasable plan tier. */
  createCheckoutSession(
    input: CreateCheckoutSessionInput,
  ): Promise<CreatedCheckoutSession>;

  /**
   * Verify the Stripe-Signature header against the raw request body and
   * normalize the result. THROWS when the signature is invalid or the payload
   * was tampered with — callers must translate that into a 400, never a 500.
   */
  constructWebhookEvent(
    rawBody: Buffer,
    signature: string,
  ): NormalizedStripeEvent;

  /**
   * Fetch current subscription state. Used to enrich checkout.session.completed,
   * which does not itself carry period/price details.
   */
  retrieveSubscription(
    stripeSubscriptionId: string,
  ): Promise<StripeSubscriptionSnapshot>;
}
