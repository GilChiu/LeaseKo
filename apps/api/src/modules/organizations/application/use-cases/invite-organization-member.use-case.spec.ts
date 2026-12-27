import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { InviteOrganizationMemberUseCase } from "./invite-organization-member.use-case";
import { IdentityProviderGateway } from "../gateways/identity-provider.gateway";
import { OrganizationInvitationRepository } from "../repositories/organization-invitation.repository";
import { TenantRepository } from "../../../tenants/application/repositories/tenant.repository";
import { TenantMembershipRepository } from "../../../tenants/application/repositories/tenant-membership.repository";
import { OrganizationInvitation } from "../../domain/entities/organization-invitation.entity";
import { SubscriptionLimitService } from "../../../billing/application/services/subscription-limit.service";

/**
 * Unit tests for InviteOrganizationMemberUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or Clerk SDK imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - Repository and identity-provider gateway are mocked entirely.
 *
 * Security invariants covered:
 * - A member cannot grant a role above their own (privilege escalation).
 * - An outstanding invitation blocks a duplicate.
 * - Nothing is persisted when the identity provider rejects the invitation.
 */

const tenant = {
  id: "tenant_A",
  clerkOrgId: "org_2abc",
  name: "Ayala Corporation",
  createdAt: new Date("2026-05-01T00:00:00.000Z"),
  updatedAt: new Date("2026-06-04T10:00:00.000Z"),
};

const invitation: OrganizationInvitation = {
  id: "invite_1",
  tenantId: "tenant_A",
  email: "new.manager@example.com",
  role: "PROPERTY_MANAGER",
  status: "PENDING",
  invitedByClerkUserId: "user_2abc",
  clerkInvitationId: "orginv_1",
  expiresAt: new Date("2026-09-05T12:00:00.000Z"),
  acceptedAt: null,
  createdAt: new Date("2026-08-29T12:00:00.000Z"),
  updatedAt: new Date("2026-08-29T12:00:00.000Z"),
};

const validInput = {
  tenantId: "tenant_A",
  email: "new.manager@example.com",
  role: "PROPERTY_MANAGER" as const,
  actorRole: "ADMIN" as const,
  actorClerkUserId: "user_2abc",
};

describe("InviteOrganizationMemberUseCase", () => {
  const mockTenants: TenantRepository = {
    findById: jest.fn(),
    findByClerkOrgId: jest.fn(),
    create: jest.fn(),
    updateName: jest.fn(),
  };

  const mockInvitations: OrganizationInvitationRepository = {
    findRedeemablePendingByEmail: jest.fn(),
    create: jest.fn(),
    updateStatus: jest.fn(),
  };

  const mockIdentityProvider: IdentityProviderGateway = {
    getUserProfile: jest.fn(),
    sendOrganizationInvitation: jest.fn(),
  };

  const mockMemberships = {
    countActive: jest.fn(),
  } as unknown as TenantMembershipRepository;

  const mockLimits = {
    assertCanAddMember: jest.fn(),
  } as unknown as SubscriptionLimitService;

  let useCase: InviteOrganizationMemberUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    (mockInvitations.findRedeemablePendingByEmail as jest.Mock).mockResolvedValue(
      null,
    );
    (mockTenants.findById as jest.Mock).mockResolvedValue(tenant);
    (
      mockIdentityProvider.sendOrganizationInvitation as jest.Mock
    ).mockResolvedValue({ id: "orginv_1" });
    (mockInvitations.create as jest.Mock).mockResolvedValue(invitation);

    (mockMemberships.countActive as jest.Mock).mockResolvedValue(0);

    useCase = new InviteOrganizationMemberUseCase(
      mockTenants,
      mockInvitations,
      mockIdentityProvider,
      mockMemberships,
      mockLimits,
    );
  });

  it("returns the persisted invitation on the happy path", async () => {
    await expect(useCase.execute(validInput)).resolves.toEqual(invitation);
  });

  it("sends the invitation through the identity provider before persisting it", async () => {
    await useCase.execute(validInput);

    expect(
      mockIdentityProvider.sendOrganizationInvitation,
    ).toHaveBeenCalledWith({
      clerkOrgId: "org_2abc",
      email: "new.manager@example.com",
      role: "PROPERTY_MANAGER",
      inviterClerkUserId: "user_2abc",
      expiresInDays: 7,
    });
    expect(mockInvitations.create).toHaveBeenCalledTimes(1);
  });

  it("persists the invitation against the caller's own tenant", async () => {
    await useCase.execute(validInput);

    expect(mockInvitations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: "tenant_A",
        email: "new.manager@example.com",
        role: "PROPERTY_MANAGER",
        invitedByClerkUserId: "user_2abc",
        clerkInvitationId: "orginv_1",
      }),
    );
  });

  it("normalizes the email to lowercase before matching and storing it", async () => {
    await useCase.execute({ ...validInput, email: "  New.Manager@Example.COM " });

    expect(
      mockInvitations.findRedeemablePendingByEmail,
    ).toHaveBeenCalledWith("tenant_A", "new.manager@example.com", expect.any(Date));
    expect(mockInvitations.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: "new.manager@example.com" }),
    );
  });

  it("forbids granting a role above the inviter's own", async () => {
    await expect(
      useCase.execute({ ...validInput, role: "OWNER", actorRole: "ADMIN" }),
    ).rejects.toThrow(ForbiddenException);

    expect(
      mockIdentityProvider.sendOrganizationInvitation,
    ).not.toHaveBeenCalled();
    expect(mockInvitations.create).not.toHaveBeenCalled();
  });

  it("allows granting a role equal to the inviter's own", async () => {
    await expect(
      useCase.execute({ ...validInput, role: "ADMIN", actorRole: "ADMIN" }),
    ).resolves.toEqual(invitation);
  });

  it("rejects a duplicate when an invitation is already pending", async () => {
    (
      mockInvitations.findRedeemablePendingByEmail as jest.Mock
    ).mockResolvedValueOnce(invitation);

    await expect(useCase.execute(validInput)).rejects.toThrow(
      ConflictException,
    );
    expect(
      mockIdentityProvider.sendOrganizationInvitation,
    ).not.toHaveBeenCalled();
  });

  it("throws NotFoundException when the tenant has no organization record", async () => {
    (mockTenants.findById as jest.Mock).mockResolvedValueOnce(null);

    await expect(useCase.execute(validInput)).rejects.toThrow(
      NotFoundException,
    );
    expect(
      mockIdentityProvider.sendOrganizationInvitation,
    ).not.toHaveBeenCalled();
  });

  // A provider failure must not leave a PENDING row behind that would block a retry.
  it("persists nothing when the identity provider rejects the invitation", async () => {
    (
      mockIdentityProvider.sendOrganizationInvitation as jest.Mock
    ).mockRejectedValueOnce(new Error("already a member"));

    await expect(useCase.execute(validInput)).rejects.toThrow(
      BadGatewayException,
    );
    expect(mockInvitations.create).not.toHaveBeenCalled();
  });

  it("propagates unexpected repository errors without swallowing them", async () => {
    const repoError = new Error("DB connection failed");
    (mockInvitations.create as jest.Mock).mockRejectedValueOnce(repoError);

    await expect(useCase.execute(validInput)).rejects.toBe(repoError);
  });

  describe("subscription member limits", () => {
    it("checks the organization's active member count against its plan", async () => {
      (mockMemberships.countActive as jest.Mock).mockResolvedValueOnce(4);

      await useCase.execute(validInput);

      expect(mockMemberships.countActive).toHaveBeenCalledWith("tenant_A");
      expect(mockLimits.assertCanAddMember).toHaveBeenCalledWith("tenant_A", 4);
    });

    // Checked before the provider call so an over-limit invite never emails
    // someone an invitation they could not act on.
    it("sends no invitation when the member limit is reached", async () => {
      const limitError = new ForbiddenException({
        code: "PLAN_LIMIT_EXCEEDED",
        message: "Your plan allows up to 2 members.",
      });
      (mockLimits.assertCanAddMember as jest.Mock).mockRejectedValueOnce(
        limitError,
      );

      await expect(useCase.execute(validInput)).rejects.toBe(limitError);
      expect(
        mockIdentityProvider.sendOrganizationInvitation,
      ).not.toHaveBeenCalled();
      expect(mockInvitations.create).not.toHaveBeenCalled();
    });
  });
});
