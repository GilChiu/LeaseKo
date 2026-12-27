import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Stripe from "stripe";
import type { AppConfig } from "../../../../common/config/app.config";
import type { StripeConfig } from "../../../../common/config/stripe.config";
import {
  CreateCheckoutSessionInput,
  CreatedCheckoutSession,
  NormalizedStripeEvent,
  PaymentGateway,
  StripeSubscriptionSnapshot,
} from "../../application/gateways/payment-gateway.gateway";
import { PlanTier } from "../../domain/entities/plan.entity";
import { SubscriptionStatus } from "../../domain/entities/subscription.entity";

/**
 * StripePaymentGateway — Stripe-backed implementation of the PaymentGateway port.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This is the ONLY file permitted to import the Stripe SDK.
 * - Every SDK shape is translated into the port's plain DTOs before leaving here,
 *   so application/domain code never sees a Stripe type.
 */
@Injectable()
export class StripePaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(StripePaymentGateway.name);
  private readonly stripe: Stripe;
  private readonly stripeConfig: StripeConfig;
  private readonly frontendUrl: string;
  /** Reverse of stripeConfig.priceIds, for mapping a webhook's price back to a tier. */
  private readonly tierByPriceId: Map<string, PlanTier>;

  constructor(private readonly config: ConfigService) {
    this.stripeConfig = this.config.getOrThrow<StripeConfig>("stripe");
    this.frontendUrl = this.config.getOrThrow<AppConfig>("app").frontendUrl;
    this.stripe = new Stripe(this.stripeConfig.secretKey);

    this.tierByPriceId = new Map(
      Object.entries(this.stripeConfig.priceIds).map(([tier, priceId]) => [
        priceId,
        tier as PlanTier,
      ]),
    );
  }

  async createCheckoutSession(
    input: CreateCheckoutSessionInput,
  ): Promise<CreatedCheckoutSession> {
    const priceId = this.priceIdFor(input.planTier);

    const session = await this.stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      // Round-trips the tenant through Stripe so checkout.session.completed can
      // identify the organization without a database lookup.
      client_reference_id: input.tenantId,
      success_url: `${this.frontendUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${this.frontendUrl}/billing/cancelled`,
    });

    if (!session.url) {
      throw new Error("Stripe did not return a Checkout session URL.");
    }
    return { id: session.id, url: session.url };
  }

  constructWebhookEvent(
    rawBody: Buffer,
    signature: string,
  ): NormalizedStripeEvent {
    // Throws on a forged/tampered payload. The caller translates that into a
    // 400 — never let it surface as an unhandled 500 (Stripe would retry).
    const event = this.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      this.stripeConfig.webhookSecret,
    );

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        return {
          type: "checkout.session.completed",
          stripeEventId: event.id,
          tenantId: session.client_reference_id,
          stripeCustomerId: this.idOf(session.customer) ?? "",
          stripeSubscriptionId: this.idOf(session.subscription),
        };
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object;
        return {
          type: event.type,
          stripeEventId: event.id,
          stripeCustomerId: this.idOf(subscription.customer) ?? "",
          stripeSubscriptionId: subscription.id,
          ...this.snapshotOf(subscription),
        };
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        return {
          type: "customer.subscription.deleted",
          stripeEventId: event.id,
          stripeCustomerId: this.idOf(subscription.customer) ?? "",
          stripeSubscriptionId: subscription.id,
          canceledAt: subscription.canceled_at
            ? this.toDate(subscription.canceled_at)
            : new Date(),
        };
      }

      default:
        return {
          type: "unhandled",
          stripeEventId: event.id,
          rawType: event.type,
        };
    }
  }

  async retrieveSubscription(
    stripeSubscriptionId: string,
  ): Promise<StripeSubscriptionSnapshot> {
    const subscription =
      await this.stripe.subscriptions.retrieve(stripeSubscriptionId);
    return this.snapshotOf(subscription);
  }

  private priceIdFor(planTier: PlanTier): string {
    const priceId =
      this.stripeConfig.priceIds[
        planTier as keyof StripeConfig["priceIds"]
      ];
    if (!priceId) {
      throw new Error(`No Stripe price is configured for plan tier ${planTier}.`);
    }
    return priceId;
  }

  /**
   * Normalize a Stripe subscription. As of the 2025 API, the billing period
   * lives on the subscription's items rather than the subscription itself.
   */
  private snapshotOf(
    subscription: Stripe.Subscription,
  ): StripeSubscriptionSnapshot {
    const item = subscription.items.data[0];
    const stripePriceId = item?.price?.id ?? null;

    return {
      status: this.mapStatus(subscription.status),
      planTier: this.tierFor(stripePriceId),
      stripePriceId,
      currentPeriodStart: item ? this.toDate(item.current_period_start) : null,
      currentPeriodEnd: item ? this.toDate(item.current_period_end) : null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    };
  }

  private tierFor(stripePriceId: string | null): PlanTier {
    if (!stripePriceId) {
      return "FREE";
    }
    const tier = this.tierByPriceId.get(stripePriceId);
    if (!tier) {
      // A price we do not recognize (e.g. configured in Stripe but not here).
      // Fail closed to FREE rather than granting unknown entitlements.
      this.logger.warn(
        `Unrecognized Stripe price ${stripePriceId}; defaulting to FREE tier.`,
      );
      return "FREE";
    }
    return tier;
  }

  /** Unknown/paused states fail closed — they must not grant paid entitlements. */
  private mapStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
    switch (status) {
      case "trialing":
        return "TRIALING";
      case "active":
        return "ACTIVE";
      case "past_due":
        return "PAST_DUE";
      case "canceled":
      case "incomplete_expired":
        return "CANCELED";
      default:
        return "INCOMPLETE";
    }
  }

  /** Stripe timestamps are unix seconds. */
  private toDate(unixSeconds: number): Date {
    return new Date(unixSeconds * 1000);
  }

  private idOf(
    value: string | { id: string } | null | undefined,
  ): string | null {
    if (!value) {
      return null;
    }
    return typeof value === "string" ? value : value.id;
  }
}
