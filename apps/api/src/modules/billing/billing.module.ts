import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { BILLING_QUEUE } from "../../common/jobs/job-names";
import { TenantsModule } from "../tenants/tenants.module";
import { PAYMENT_GATEWAY } from "./application/gateways/payment-gateway.gateway";
import { STRIPE_WEBHOOK_EVENT_REPOSITORY } from "./application/repositories/stripe-webhook-event.repository";
import { SUBSCRIPTION_REPOSITORY } from "./application/repositories/subscription.repository";
import { SubscriptionLimitService } from "./application/services/subscription-limit.service";
import { CreateCheckoutSessionUseCase } from "./application/use-cases/create-checkout-session.use-case";
import { ReceiveStripeWebhookUseCase } from "./application/use-cases/receive-stripe-webhook.use-case";
import { UpsertSubscriptionFromStripeEventUseCase } from "./application/use-cases/upsert-subscription-from-stripe-event.use-case";
import { StripePaymentGateway } from "./infrastructure/gateways/stripe-payment.gateway";
import { BillingWebhookProcessor } from "./infrastructure/billing-webhook.processor";
import { PrismaStripeWebhookEventRepository } from "./infrastructure/repositories/prisma-stripe-webhook-event.repository";
import { PrismaSubscriptionRepository } from "./infrastructure/repositories/prisma-subscription.repository";
import { BillingController } from "./presentation/billing.controller";
import { BillingWebhookController } from "./presentation/billing-webhook.controller";

/**
 * BillingModule — Bounded context: Subscriptions and billing.
 *
 * Owns the local mirror of Stripe subscription state and the plan limits
 * derived from it.
 *
 * Dependency direction: this module imports only TenantsModule. The modules
 * whose creation it limits (Properties, Units, Organizations, Documents) import
 * BillingModule for SubscriptionLimitService — so the graph stays acyclic,
 * which is why the limit service takes usage counts as arguments rather than
 * querying those modules' repositories itself.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - Only infrastructure/ files may use PrismaService or the Stripe SDK.
 * - Use cases depend on repository/gateway interfaces via DI tokens.
 * - Controllers MUST NOT inject PrismaService or a repository implementation.
 */
@Module({
  imports: [TenantsModule, BullModule.registerQueue({ name: BILLING_QUEUE })],
  controllers: [BillingController, BillingWebhookController],
  providers: [
    {
      provide: SUBSCRIPTION_REPOSITORY,
      useClass: PrismaSubscriptionRepository,
    },
    {
      provide: STRIPE_WEBHOOK_EVENT_REPOSITORY,
      useClass: PrismaStripeWebhookEventRepository,
    },
    {
      provide: PAYMENT_GATEWAY,
      useClass: StripePaymentGateway,
    },
    SubscriptionLimitService,
    CreateCheckoutSessionUseCase,
    ReceiveStripeWebhookUseCase,
    UpsertSubscriptionFromStripeEventUseCase,
    BillingWebhookProcessor,
  ],
  exports: [SubscriptionLimitService, SUBSCRIPTION_REPOSITORY],
})
export class BillingModule {}
