import { OrganizationRole } from "../../../../common/types/organization-role.type";
import {
  InvitationStatus,
  OrganizationInvitation,
} from "../../domain/entities/organization-invitation.entity";

/**
 * OrganizationInvitationRepository — application-layer interface for
 * OrganizationInvitation data access.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This interface MUST NOT import from @prisma/client or PrismaService.
 * - Use cases MUST inject this interface via ORGANIZATION_INVITATION_REPOSITORY.
 * - Every method takes tenantId and filters on it — an invitation belonging to
 *   another organization is indistinguishable from one that does not exist.
 */
export const ORGANIZATION_INVITATION_REPOSITORY = Symbol(
  "ORGANIZATION_INVITATION_REPOSITORY",
);

export interface CreateOrganizationInvitationInput {
  tenantId: string;
  email: string;
  role: OrganizationRole;
  invitedByClerkUserId: string;
  clerkInvitationId: string | null;
  expiresAt: Date;
}

export interface OrganizationInvitationRepository {
  /**
   * Find the tenant's outstanding, not-yet-expired PENDING invitation for an
   * email address. Matching is case-insensitive; callers normalize to lowercase
   * before storing.
   *
   * Expired invitations are excluded so a lapsed invitation neither blocks a
   * re-invite nor can be redeemed.
   */
  findRedeemablePendingByEmail(
    tenantId: string,
    email: string,
    now: Date,
  ): Promise<OrganizationInvitation | null>;

  create(
    input: CreateOrganizationInvitationInput,
  ): Promise<OrganizationInvitation>;

  /**
   * Transition an invitation to a terminal status.
   * `acceptedAt` is stamped only when moving to ACCEPTED.
   * Returns null when the invitation does not exist OR belongs to another tenant.
   */
  updateStatus(
    id: string,
    tenantId: string,
    status: InvitationStatus,
  ): Promise<OrganizationInvitation | null>;
}
