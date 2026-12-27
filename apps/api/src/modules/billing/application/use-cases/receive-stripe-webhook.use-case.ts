import { BadRequestException, Inject, Injectable, Logger } from "@nestjs/common";
import { ErrorCode } from "../../../../common/errors/error-codes";
import {
  BILLING_JOBS,
  BILLING_QUEUE,
} from "../../../../common/jobs/job-names";
import { JOB_QUEUE, JobQueue } from "../../../../common/jobs/job-queue.port";
import {
  NormalizedStripeEvent,
  PAYMENT_GATEWAY,
  PaymentGateway,
} from "../gateways/payment-gateway.gateway";
import {
  SUBSCRIPTION_REPOSITORY,
  SubscriptionRepository,
} from "../repositories/subscription.repository";

/** Queued for BillingWebhookProcessor to apply. Carries tenantId per constitution. */
export interface BillingWebhookJobData {
  tenantId: string;
  event: NormalizedStripeEvent;
}

/**
 * ReceiveStripeWebhookUseCase — verifies an inbound Stripe webhook and hands the
 * database work to the billing queue.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService, @prisma/client, or the Stripe SDK.
 * - Work not required for the HTTP response is offloaded via the JobQueue port.
 *
 * Security invariants:
 * - Signature verification happens BEFORE any payload field is trusted.
 * - A bad signature surfaces as 400, never 500: the global exception filter maps
 *   an unhandled error to 500, and Stripe retries 5xx indefinitely — a forged or
 *   malformed payload will never succeed, so it must fail fast instead.
 * - tenantId is taken from Stripe's verified payload (client_reference_id) or
 *   resolved from a known Stripe customer — never from the HTTP request itself.
 */
@Injectable()
export class ReceiveStripeWebhookUseCase {
  private readonly logger = new Logger(ReceiveStripeWebhookUseCase.name);

  constructor(
    @Inject(PAYMENT_GATEWAY)
    private readonly payments: PaymentGateway,
    @Inject(SUBSCRIPTION_REPOSITORY)
    private readonly subscriptions: SubscriptionRepository,
    @Inject(JOB_QUEUE)
    private readonly jobs: JobQueue,
  ) {}

  async execute(rawBody: Buffer | undefined, signature: string): Promise<void> {
    if (!rawBody || !signature) {
      throw new BadRequestException({
        code: ErrorCode.INVALID_WEBHOOK_SIGNATURE,
        message: "Missing Stripe signature or request body.",
      });
    }

    let event: NormalizedStripeEvent;
    try {
      event = this.payments.constructWebhookEvent(rawBody, signature);
    } catch {
      // Deliberately not surfacing the provider's message — it can echo request
      // content back to an unauthenticated caller.
      throw new BadRequestException({
        code: ErrorCode.INVALID_WEBHOOK_SIGNATURE,
        message: "Invalid Stripe webhook signature.",
      });
    }

    if (event.type === "unhandled") {
      this.logger.debug(`Ignoring unhandled Stripe event ${event.rawType}.`);
      return;
    }

    const tenantId = await this.resolveTenantId(event);
    if (!tenantId) {
      // Acknowledged on purpose: a subscription belonging to another system
      // sharing this Stripe account will never resolve, and returning an error
      // would put Stripe into a permanent retry loop over an event we ignore.
      this.logger.warn(
        `No subscription matches Stripe customer ${event.stripeCustomerId}; skipping ${event.type}.`,
      );
      return;
    }

    // Keyed on the Stripe event id so a redelivered event is dropped at the
    // queue when the transport supports it; the processor's ledger check
    // remains the real idempotency guarantee.
    await this.jobs.enqueue<BillingWebhookJobData>(
      BILLING_QUEUE,
      BILLING_JOBS.processWebhookEvent,
      { tenantId, event },
      { dedupeKey: event.stripeEventId },
    );
  }

  private async resolveTenantId(
    event: Exclude<NormalizedStripeEvent, { type: "unhandled" }>,
  ): Promise<string | null> {
    // checkout.session.completed carries the tenant we set when creating the
    // session, so the very first event needs no local record to resolve.
    if (event.type === "checkout.session.completed" && event.tenantId) {
      return event.tenantId;
    }

    if (!event.stripeCustomerId) {
      return null;
    }

    const existing = await this.subscriptions.findByStripeCustomerId(
      event.stripeCustomerId,
    );
    return existing?.tenantId ?? null;
  }
}
