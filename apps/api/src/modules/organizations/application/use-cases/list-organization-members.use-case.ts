import { Inject, Injectable } from "@nestjs/common";
import {
  TENANT_MEMBERSHIP_REPOSITORY,
  TenantMembershipRepository,
} from "../../../tenants/application/repositories/tenant-membership.repository";
import { OrganizationMember } from "../../domain/entities/organization-member.entity";

/**
 * ListOrganizationMembersUseCase — lists the ACTIVE staff of the caller's organization.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - tenantId MUST come from verified request context (supplied by controller).
 *
 * REMOVED memberships are excluded by the repository, so a removed member
 * disappears from the list without their historical row being destroyed.
 */
@Injectable()
export class ListOrganizationMembersUseCase {
  constructor(
    @Inject(TENANT_MEMBERSHIP_REPOSITORY)
    private readonly memberships: TenantMembershipRepository,
  ) {}

  async execute(input: { tenantId: string }): Promise<OrganizationMember[]> {
    const rows = await this.memberships.findActiveMembersWithUser(
      input.tenantId,
    );

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      clerkUserId: row.user.clerkUserId,
      email: row.user.email,
      firstName: row.user.firstName,
      lastName: row.user.lastName,
      role: row.role,
      joinedAt: row.createdAt,
    }));
  }
}
