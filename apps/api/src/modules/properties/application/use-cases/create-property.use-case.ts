import { Inject, Injectable } from '@nestjs/common';
import {
  PROPERTY_REPOSITORY,
  PropertyRepository,
} from '../repositories/property.repository';
import { SubscriptionLimitService } from '../../../billing/application/services/subscription-limit.service';
import { CreatePropertyInput } from '../types/property-repository.types';
import { Property } from '../../domain/entities/property.entity';

/**
 * CreatePropertyUseCase — creates a new Property under the current tenant.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - MUST NOT read HTTP request objects or parse JWTs.
 * - Depends on PropertyRepository interface via PROPERTY_REPOSITORY token only.
 * - tenantId MUST come from verified request context (supplied by controller).
 *
 * Enforces the tenant's subscription property limit before creating (US 32.5).
 */
@Injectable()
export class CreatePropertyUseCase {
  constructor(
    @Inject(PROPERTY_REPOSITORY)
    private readonly properties: PropertyRepository,
    private readonly limits: SubscriptionLimitService,
  ) {}

  async execute(input: CreatePropertyInput): Promise<Property> {
    const currentCount = await this.properties.countByTenant(input.tenantId);
    await this.limits.assertCanAddProperty(input.tenantId, currentCount);

    return this.properties.create(input);
  }
}
