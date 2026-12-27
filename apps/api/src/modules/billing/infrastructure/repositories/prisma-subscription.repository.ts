import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../../database/prisma/prisma.service";
import { Subscription } from "../../domain/entities/subscription.entity";
import {
  SubscriptionRepository,
  UpsertSubscriptionInput,
} from "../../application/repositories/subscription.repository";

/**
 * PrismaSubscriptionRepository — infrastructure implementation of SubscriptionRepository.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This class is the ONLY place PrismaService may be used for Subscription data.
 * - Application layer MUST inject via SUBSCRIPTION_REPOSITORY.
 *
 * Subscription.tenantId is unique, so the upsert keys off it directly: the row
 * is created by the first checkout.session.completed and updated by every
 * subsequent customer.subscription.* event.
 */
@Injectable()
export class PrismaSubscriptionRepository implements SubscriptionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByTenantId(tenantId: string): Promise<Subscription | null> {
    return this.prisma.subscription.findUnique({ where: { tenantId } });
  }

  async findByStripeCustomerId(
    stripeCustomerId: string,
  ): Promise<Subscription | null> {
    return this.prisma.subscription.findUnique({ where: { stripeCustomerId } });
  }

  async upsertByTenantId(
    input: UpsertSubscriptionInput,
  ): Promise<Subscription> {
    const { tenantId, ...values } = input;
    return this.prisma.subscription.upsert({
      where: { tenantId },
      create: { tenantId, ...values },
      update: values,
    });
  }
}
