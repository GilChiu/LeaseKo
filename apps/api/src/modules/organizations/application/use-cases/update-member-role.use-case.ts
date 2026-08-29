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
import { OrganizationMember } from "../../domain/entities/organization-member.entity";

/**
 * UpdateMemberRoleUseCase — changes a staff member's role within the caller's
 * organization.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService or @prisma/client.
 * - tenantId and the actor's role MUST come from verified request context.
 *
 * Security invariants:
 * - The membership is looked up by { id, tenantId }, so a membership in another
 *   organization is indistinguishable from one that does not exist (404).
 * - A member may not change the role of someone who outranks them, nor grant a
 *   role above their own (mirrors RemoveOrganizationMemberUseCase and
 *   InviteOrganizationMemberUseCase respectively) — an ADMIN can neither touch
 *   an OWNER nor promote anyone to OWNER.
 * - Demoting the organization's last ACTIVE OWNER is rejected, so an
 *   organization is never left with nobody able to administer it.
 */
@Injectable()
export class UpdateMemberRoleUseCase {
  constructor(
    @Inject(TENANT_MEMBERSHIP_REPOSITORY)
    private readonly memberships: TenantMembershipRepository,
  ) {}

  async execute(input: {
    membershipId: string;
    tenantId: string;
    actorRole: OrganizationRole;
    newRole: OrganizationRole;
  }): Promise<OrganizationMember> {
    const target = await this.memberships.findByIdForTenant(
      input.membershipId,
      input.tenantId,
    );

    if (!target || target.status === "REMOVED") {
      throw new NotFoundException("Organization member not found.");
    }

    if (!outranksOrEquals(input.actorRole, target.role)) {
      throw new ForbiddenException(
        "Cannot change the role of a member with a higher organization role.",
      );
    }

    if (!outranksOrEquals(input.actorRole, input.newRole)) {
      throw new ForbiddenException(
        "Cannot grant a role above your own organization role.",
      );
    }

    if (target.role === "OWNER" && input.newRole !== "OWNER") {
      const owners = await this.memberships.countActiveByRole(
        input.tenantId,
        "OWNER",
      );
      if (owners <= 1) {
        throw new ConflictException(
          "Cannot demote the last owner of the organization.",
        );
      }
    }

    const updated = await this.memberships.updateRole(
      input.membershipId,
      input.tenantId,
      input.newRole,
    );

    if (!updated) {
      throw new NotFoundException("Organization member not found.");
    }

    return {
      id: updated.id,
      userId: updated.userId,
      clerkUserId: updated.user.clerkUserId,
      email: updated.user.email,
      firstName: updated.user.firstName,
      lastName: updated.user.lastName,
      role: updated.role,
      joinedAt: updated.createdAt,
    };
  }
}
