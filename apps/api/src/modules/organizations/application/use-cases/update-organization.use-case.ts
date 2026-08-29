import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  TENANT_REPOSITORY,
  TenantRepository,
} from "../../../tenants/application/repositories/tenant.repository";
import { Organization } from "../../domain/entities/organization.entity";

/**
 * UpdateOrganizationUseCase — renames the caller's own organization.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - tenantId MUST come from verified request context (supplied by controller).
 *
 * Security invariants:
 * - The update targets the caller's own tenantId, so no other organization is
 *   reachable regardless of what the request body contains.
 * - clerkOrgId is not updatable — it is the identity provider's key.
 *
 * The name is not pushed back to Clerk: Clerk remains the source of truth for
 * org identity, and POST /tenants/sync reconciles the local name on next login.
 */
@Injectable()
export class UpdateOrganizationUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenants: TenantRepository,
  ) {}

  async execute(input: {
    tenantId: string;
    name: string;
  }): Promise<Organization> {
    const updated = await this.tenants.updateName(input.tenantId, input.name);
    if (!updated) {
      throw new NotFoundException("Organization not found.");
    }
    return updated;
  }
}
