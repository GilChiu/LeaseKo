import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  TENANT_REPOSITORY,
  TenantRepository,
} from "../../../tenants/application/repositories/tenant.repository";
import { Organization } from "../../domain/entities/organization.entity";

/**
 * GetOrganizationUseCase — returns the organization backing the caller's tenant.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - tenantId MUST come from verified request context (supplied by controller).
 *
 * Security invariant:
 * - The lookup key is the caller's own tenantId, so there is no cross-tenant
 *   read to guard against — a caller can only ever resolve their own org.
 */
@Injectable()
export class GetOrganizationUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenants: TenantRepository,
  ) {}

  async execute(input: { tenantId: string }): Promise<Organization> {
    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) {
      throw new NotFoundException("Organization not found.");
    }
    return tenant;
  }
}
