import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClerkClient, ClerkClient } from "@clerk/backend";
import { OrganizationRole } from "../../../../common/types/organization-role.type";
import {
  IdentityProviderGateway,
  IdentityUserProfile,
  SendOrganizationInvitationInput,
  SentOrganizationInvitation,
} from "../../application/gateways/identity-provider.gateway";

/**
 * Clerk exposes only two org roles out of the box. LeaseKo's four roles map down
 * to them for Clerk-side permissions; the LeaseKo role stored on TenantMembership
 * stays authoritative for everything this API authorizes.
 */
function toClerkRole(role: OrganizationRole): "org:admin" | "org:member" {
  return role === "OWNER" || role === "ADMIN" ? "org:admin" : "org:member";
}

/**
 * ClerkIdentityProviderGateway — Clerk-backed implementation of IdentityProviderGateway.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This is the ONLY place the Clerk organization/user SDK is called.
 * - Use cases depend on the IDENTITY_PROVIDER_GATEWAY port, not this class.
 */
@Injectable()
export class ClerkIdentityProviderGateway implements IdentityProviderGateway {
  private readonly clerk: ClerkClient;

  constructor(private readonly config: ConfigService) {
    this.clerk = createClerkClient({
      secretKey: this.config.getOrThrow<string>("clerk.secretKey"),
    });
  }

  async getUserProfile(clerkUserId: string): Promise<IdentityUserProfile> {
    const user = await this.clerk.users.getUser(clerkUserId);

    const primary = user.emailAddresses.find(
      (address) => address.id === user.primaryEmailAddressId,
    );

    return {
      email: primary?.emailAddress ?? null,
      firstName: user.firstName,
      lastName: user.lastName,
    };
  }

  async sendOrganizationInvitation(
    input: SendOrganizationInvitationInput,
  ): Promise<SentOrganizationInvitation> {
    const invitation =
      await this.clerk.organizations.createOrganizationInvitation({
        organizationId: input.clerkOrgId,
        emailAddress: input.email,
        role: toClerkRole(input.role),
        inviterUserId: input.inviterClerkUserId,
        expiresInDays: input.expiresInDays,
      });

    return { id: invitation.id };
  }
}
