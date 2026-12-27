import {
  BadGatewayException,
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
  TENANT_REPOSITORY,
  TenantRepository,
} from "../../../tenants/application/repositories/tenant.repository";
import {
  TENANT_MEMBERSHIP_REPOSITORY,
  TenantMembershipRepository,
} from "../../../tenants/application/repositories/tenant-membership.repository";
import { SubscriptionLimitService } from "../../../billing/application/services/subscription-limit.service";
import {
  INVITATION_TTL_DAYS,
  OrganizationInvitation,
} from "../../domain/entities/organization-invitation.entity";
import {
  IDENTITY_PROVIDER_GATEWAY,
  IdentityProviderGateway,
} from "../gateways/identity-provider.gateway";
import {
  ORGANIZATION_INVITATION_REPOSITORY,
  OrganizationInvitationRepository,
} from "../repositories/organization-invitation.repository";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * InviteOrganizationMemberUseCase — invites someone to join the caller's
 * organization as staff.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import PrismaService, @prisma/client, or the Clerk SDK.
 * - tenantId and the actor's role MUST come from verified request context.
 *
 * Security invariants:
 * - A member may not grant a role above their own, which stops an ADMIN from
 *   minting an OWNER and escalating through a second account.
 * - The invitation is written with the caller's own tenantId, so it can never
 *   land in another organization.
 *
 * Ordering: the invitation is registered with the identity provider FIRST, and
 * only persisted locally once that succeeds. A provider failure therefore leaves
 * no orphaned PENDING row that would block a later retry.
 */
@Injectable()
export class InviteOrganizationMemberUseCase {
  constructor(
    @Inject(TENANT_REPOSITORY)
    private readonly tenants: TenantRepository,
    @Inject(ORGANIZATION_INVITATION_REPOSITORY)
    private readonly invitations: OrganizationInvitationRepository,
    @Inject(IDENTITY_PROVIDER_GATEWAY)
    private readonly identityProvider: IdentityProviderGateway,
    @Inject(TENANT_MEMBERSHIP_REPOSITORY)
    private readonly memberships: TenantMembershipRepository,
    private readonly limits: SubscriptionLimitService,
  ) {}

  async execute(input: {
    tenantId: string;
    email: string;
    role: OrganizationRole;
    actorRole: OrganizationRole;
    actorClerkUserId: string;
  }): Promise<OrganizationInvitation> {
    if (!outranksOrEquals(input.actorRole, input.role)) {
      throw new ForbiddenException(
        "Cannot grant an organization role above your own.",
      );
    }

    const email = input.email.trim().toLowerCase();

    const existing = await this.invitations.findRedeemablePendingByEmail(
      input.tenantId,
      email,
      new Date(),
    );
    if (existing) {
      throw new ConflictException(
        "An invitation for this email address is already pending.",
      );
    }

    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) {
      throw new NotFoundException("Organization not found.");
    }

    // Checked before contacting the identity provider, so an over-limit invite
    // never sends an email the recipient could not act on.
    const activeMembers = await this.memberships.countActive(input.tenantId);
    await this.limits.assertCanAddMember(input.tenantId, activeMembers);

    let sent: { id: string };
    try {
      sent = await this.identityProvider.sendOrganizationInvitation({
        clerkOrgId: tenant.clerkOrgId,
        email,
        role: input.role,
        inviterClerkUserId: input.actorClerkUserId,
        expiresInDays: INVITATION_TTL_DAYS,
      });
    } catch (e) {
      throw new BadGatewayException(
        `Failed to send the organization invitation: ${(e as Error).message}`,
      );
    }

    return this.invitations.create({
      tenantId: input.tenantId,
      email,
      role: input.role,
      invitedByClerkUserId: input.actorClerkUserId,
      clerkInvitationId: sent.id,
      expiresAt: new Date(Date.now() + INVITATION_TTL_DAYS * MS_PER_DAY),
    });
  }
}
