import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  OrganizationRole,
  outranksOrEquals,
} from "../../../../common/types/organization-role.type";
import {
  TENANT_MEMBERSHIP_REPOSITORY,
  TenantMembershipRepository,
} from "../../../tenants/application/repositories/tenant-membership.repository";

/**
 * RemoveOrganizationMemberUseCase — revokes a staff member's access to the
 * organization by marking their membership REMOVED.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - tenantId and the actor's role MUST come from verified request context.
 *
 * Security invariants:
 * - The membership is looked up by { id, tenantId }, so a membership in another
 *   organization is indistinguishable from one that does not exist (404).
 * - A member may not remove someone who outranks them, which stops an ADMIN from
 *   evicting an OWNER and seizing the organization.
 * - The last ACTIVE OWNER cannot be removed, so an organization is never left
 *   with nobody able to administer it.
 */
@Injectable()
export class RemoveOrganizationMemberUseCase {
  constructor(
    @Inject(TENANT_MEMBERSHIP_REPOSITORY)
    private readonly memberships: TenantMembershipRepository,
  ) {}

  async execute(input: {
    membershipId: string;
    tenantId: string;
    actorRole: OrganizationRole;
  }): Promise<void> {
    const target = await this.memberships.findByIdForTenant(
      input.membershipId,
      input.tenantId,
    );

    if (!target || target.status === "REMOVED") {
      throw new NotFoundException("Organization member not found.");
    }

    if (!outranksOrEquals(input.actorRole, target.role)) {
      throw new ForbiddenException(
        "Cannot remove a member with a higher organization role.",
      );
    }

    if (target.role === "OWNER") {
      const owners = await this.memberships.countActiveByRole(
        input.tenantId,
        "OWNER",
      );
      if (owners <= 1) {
        throw new ConflictException(
          "Cannot remove the last owner of the organization.",
        );
      }
    }

    await this.memberships.markRemoved(input.membershipId, input.tenantId);
  }
}
