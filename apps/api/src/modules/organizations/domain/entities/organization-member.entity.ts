import { OrganizationRole } from "../../../../common/types/organization-role.type";

/**
 * OrganizationMember — a staff user's ACTIVE membership in an organization,
 * enriched with the identity fields needed to display them in a member list.
 *
 * Backed by TenantMembership joined to User.
 */
export interface OrganizationMember {
  id: string;
  userId: string;
  clerkUserId: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  role: OrganizationRole;
  joinedAt: Date;
}
