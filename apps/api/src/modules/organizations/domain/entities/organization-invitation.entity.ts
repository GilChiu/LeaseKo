import { OrganizationRole } from "../../../../common/types/organization-role.type";

export type InvitationStatus = "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";

/**
 * OrganizationInvitation — an outstanding offer for someone to join an
 * organization as staff, mirrored into Clerk so the recipient can accept it
 * through Clerk's hosted flow.
 *
 * Unrelated to TenantUser invitations, which onboard renters into the portal.
 */
export interface OrganizationInvitation {
  id: string;
  tenantId: string;
  email: string;
  role: OrganizationRole;
  status: InvitationStatus;
  invitedByClerkUserId: string;
  clerkInvitationId: string | null;
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** How long a new invitation stays valid. Mirrored to Clerk as expiresInDays. */
export const INVITATION_TTL_DAYS = 7;

export function isInvitationExpired(
  invitation: Pick<OrganizationInvitation, "expiresAt">,
  now: Date,
): boolean {
  return invitation.expiresAt.getTime() <= now.getTime();
}
