import { Inject, Injectable } from "@nestjs/common";
import { OrganizationRole } from "../../../../common/types/organization-role.type";
import {
  USER_REPOSITORY,
  UserRepository,
} from "../../../users/application/repositories/user.repository";
import {
  TENANT_MEMBERSHIP_REPOSITORY,
  TenantMembershipRepository,
} from "../../../tenants/application/repositories/tenant-membership.repository";
import {
  TENANT_REPOSITORY,
  TenantRecord,
  TenantRepository,
} from "../../../tenants/application/repositories/tenant.repository";
import {
  IDENTITY_PROVIDER_GATEWAY,
  IdentityProviderGateway,
  IdentityUserProfile,
} from "../gateways/identity-provider.gateway";
import {
  ORGANIZATION_INVITATION_REPOSITORY,
  OrganizationInvitationRepository,
} from "../repositories/organization-invitation.repository";

export interface SyncOrganizationInput {
  clerkOrgId: string;
  name: string;
  clerkUserId: string;
}

/**
 * SyncOrganizationUseCase — reconciles the caller's Clerk organization session
 * into local records: the Tenant, their User row, and their TenantMembership.
 *
 * Called by the frontend after org creation or switching. Clerk is the source of
 * truth for *whether* someone belongs to an org — a JWT only carries an `o.id`
 * claim for orgs the user is actually a member of — so mirroring that membership
 * locally is safe. LeaseKo owns only the finer-grained OrganizationRole.
 *
 * Role assignment for a first-time member, in order:
 *  1. A redeemable invitation for their email → its role, invitation marked ACCEPTED.
 *  2. Nobody else owns the org yet → OWNER, so the founder can administer it.
 *  3. Otherwise → STAFF (least privilege); an OWNER/ADMIN can promote them later.
 *
 * A membership previously marked REMOVED is NOT silently restored: reinstating
 * requires a fresh invitation, otherwise removing someone from LeaseKo would be
 * undone the next time they hit sync.
 */
@Injectable()
export class SyncOrganizationUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenantRepository: TenantRepository,
    @Inject(USER_REPOSITORY)
    private readonly users: UserRepository,
    @Inject(TENANT_MEMBERSHIP_REPOSITORY)
    private readonly memberships: TenantMembershipRepository,
    @Inject(ORGANIZATION_INVITATION_REPOSITORY)
    private readonly invitations: OrganizationInvitationRepository,
    @Inject(IDENTITY_PROVIDER_GATEWAY)
    private readonly identityProvider: IdentityProviderGateway,
  ) {}

  async execute(input: SyncOrganizationInput): Promise<TenantRecord> {
    const tenant = await this.upsertTenant(input);
    const profile = await this.identityProvider.getUserProfile(
      input.clerkUserId,
    );
    const user = await this.upsertUser(input.clerkUserId, profile);

    await this.ensureMembership(tenant.id, user.id, profile.email);

    return tenant;
  }

  private async upsertTenant(
    input: SyncOrganizationInput,
  ): Promise<TenantRecord> {
    const existing = await this.tenantRepository.findByClerkOrgId(
      input.clerkOrgId,
    );

    if (existing) {
      if (existing.name !== input.name) {
        const updated = await this.tenantRepository.updateName(
          existing.id,
          input.name,
        );
        return updated ?? existing;
      }
      return existing;
    }

    return this.tenantRepository.create({
      clerkOrgId: input.clerkOrgId,
      name: input.name,
    });
  }

  private async upsertUser(
    clerkUserId: string,
    profile: IdentityUserProfile,
  ): Promise<{ id: string }> {
    const existing = await this.users.findByClerkUserId(clerkUserId);
    if (existing) {
      return existing;
    }
    return this.users.create({ clerkUserId, ...profile });
  }

  private async ensureMembership(
    tenantId: string,
    userId: string,
    email: string | null,
  ): Promise<void> {
    const existing = await this.memberships.findMembership(userId, tenantId);
    if (existing) {
      return;
    }

    const role = await this.resolveInitialRole(tenantId, email);
    await this.memberships.create({ userId, tenantId, role });
  }

  private async resolveInitialRole(
    tenantId: string,
    email: string | null,
  ): Promise<OrganizationRole> {
    if (email) {
      const invitation = await this.invitations.findRedeemablePendingByEmail(
        tenantId,
        email.trim().toLowerCase(),
        new Date(),
      );
      if (invitation) {
        await this.invitations.updateStatus(invitation.id, tenantId, "ACCEPTED");
        return invitation.role;
      }
    }

    const owners = await this.memberships.countActiveByRole(tenantId, "OWNER");
    return owners === 0 ? "OWNER" : "STAFF";
  }
}
