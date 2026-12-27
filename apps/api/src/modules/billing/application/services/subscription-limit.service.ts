import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { ErrorCode } from "../../../../common/errors/error-codes";
import {
  ENTITLED_STATUSES,
  PLAN_LIMITS,
  PlanLimits,
  PlanTier,
} from "../../domain/entities/plan.entity";
import {
  SUBSCRIPTION_REPOSITORY,
  SubscriptionRepository,
} from "../repositories/subscription.repository";

/**
 * SubscriptionLimitService — enforces per-plan resource caps (US 32.5).
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService, @prisma/client, or the Stripe SDK.
 *
 * Callers pass in their own current usage rather than this service querying the
 * property/unit/membership/document repositories itself. That keeps BillingModule
 * free of dependencies on those modules — they already depend on it — so no
 * circular module reference is possible.
 *
 * Limits gate the creation of NEW records only. Nothing here reads or deletes
 * existing data, so a downgrade never makes stored records inaccessible.
 */
@Injectable()
export class SubscriptionLimitService {
  constructor(
    @Inject(SUBSCRIPTION_REPOSITORY)
    private readonly subscriptions: SubscriptionRepository,
  ) {}

  async assertCanAddProperty(
    tenantId: string,
    currentCount: number,
  ): Promise<void> {
    const { maxProperties } = await this.limitsFor(tenantId);
    this.assertWithin(currentCount, 1, maxProperties, "properties");
  }

  async assertCanAddUnit(
    tenantId: string,
    currentCount: number,
  ): Promise<void> {
    const { maxUnits } = await this.limitsFor(tenantId);
    this.assertWithin(currentCount, 1, maxUnits, "units");
  }

  async assertCanAddMember(
    tenantId: string,
    currentActiveCount: number,
  ): Promise<void> {
    const { maxUsers } = await this.limitsFor(tenantId);
    this.assertWithin(currentActiveCount, 1, maxUsers, "members");
  }

  async assertCanUploadDocument(
    tenantId: string,
    currentTotalBytes: number,
    incomingBytes: number,
  ): Promise<void> {
    const { maxStorageBytes } = await this.limitsFor(tenantId);
    this.assertWithin(
      currentTotalBytes,
      incomingBytes,
      maxStorageBytes,
      "document storage",
    );
  }

  /**
   * The tier whose limits currently apply. A tenant with no subscription — or
   * one whose subscription has lapsed — falls back to FREE. PAST_DUE keeps paid
   * limits as a grace period (see ENTITLED_STATUSES).
   */
  private async limitsFor(tenantId: string): Promise<PlanLimits> {
    const subscription = await this.subscriptions.findByTenantId(tenantId);
    const tier: PlanTier =
      subscription && ENTITLED_STATUSES.includes(subscription.status)
        ? subscription.planTier
        : "FREE";
    return PLAN_LIMITS[tier];
  }

  private assertWithin(
    current: number,
    increment: number,
    limit: number | null,
    resource: string,
  ): void {
    if (limit === null) {
      return;
    }
    if (current + increment > limit) {
      throw new ForbiddenException({
        code: ErrorCode.PLAN_LIMIT_EXCEEDED,
        message: `Your plan allows up to ${limit} ${resource}. Upgrade your subscription to add more.`,
      });
    }
  }
}
