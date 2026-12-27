import { Injectable } from "@nestjs/common";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import { PrismaService } from "../../../../database/prisma/prisma.service";
import {
  RecordProcessedEventInput,
  StripeWebhookEventRepository,
} from "../../application/repositories/stripe-webhook-event.repository";

/**
 * PrismaStripeWebhookEventRepository — infrastructure implementation of the
 * webhook idempotency ledger.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This class is the ONLY place PrismaService may be used for this model.
 * - Application layer MUST inject via STRIPE_WEBHOOK_EVENT_REPOSITORY.
 *
 * Error normalization:
 * - P2002 on stripe_event_id means a concurrent worker recorded the same event
 *   first. That is the exact state we want, so it is swallowed rather than
 *   failing the job and provoking a BullMQ retry.
 */
@Injectable()
export class PrismaStripeWebhookEventRepository
  implements StripeWebhookEventRepository
{
  constructor(private readonly prisma: PrismaService) {}

  async existsByStripeEventId(stripeEventId: string): Promise<boolean> {
    const found = await this.prisma.stripeWebhookEvent.findUnique({
      where: { stripeEventId },
      select: { id: true },
    });
    return found !== null;
  }

  async recordProcessed(input: RecordProcessedEventInput): Promise<void> {
    try {
      await this.prisma.stripeWebhookEvent.create({ data: input });
    } catch (e) {
      if (e instanceof PrismaClientKnownRequestError && e.code === "P2002") {
        return;
      }
      throw e;
    }
  }
}
