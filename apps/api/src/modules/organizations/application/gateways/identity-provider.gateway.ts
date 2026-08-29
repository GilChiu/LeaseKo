import { OrganizationRole } from "../../../../common/types/organization-role.type";

/**
 * IdentityProviderGateway — port for the identity provider (Clerk) that owns
 * user identities and organization membership.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - Use cases depend on this port, never on the Clerk SDK directly.
 * - The Clerk-backed implementation lives in infrastructure/gateways/.
 */
export const IDENTITY_PROVIDER_GATEWAY = Symbol("IDENTITY_PROVIDER_GATEWAY");

export interface IdentityUserProfile {
  email: string | null;
  firstName: string | null;
  lastName: string | null;
}

export interface SendOrganizationInvitationInput {
  clerkOrgId: string;
  email: string;
  role: OrganizationRole;
  /** Clerk user ID of the inviter, for attribution in the invitation email. */
  inviterClerkUserId: string;
  expiresInDays: number;
}

export interface SentOrganizationInvitation {
  /** The provider's invitation ID, stored for later correlation. */
  id: string;
}

export interface IdentityProviderGateway {
  /**
   * Fetch a user's profile from the identity provider.
   *
   * The email MUST come from here rather than the request body: it decides which
   * pending invitation a user redeems, so a client-supplied address would let
   * someone claim an invitation addressed to a colleague.
   */
  getUserProfile(clerkUserId: string): Promise<IdentityUserProfile>;

  /**
   * Deliver an invitation to join the organization.
   * Throws when the provider rejects the request (e.g. already a member).
   *
   * LeaseKo's OrganizationRole is finer-grained than the provider's org roles;
   * the implementation maps ours down to theirs and treats the local role as
   * authoritative for LeaseKo authorization.
   */
  sendOrganizationInvitation(
    input: SendOrganizationInvitationInput,
  ): Promise<SentOrganizationInvitation>;
}
