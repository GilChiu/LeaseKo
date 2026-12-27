import { SyncOrganizationUseCase } from "./sync-organization.use-case";
import { IdentityProviderGateway } from "../gateways/identity-provider.gateway";
import { OrganizationInvitationRepository } from "../repositories/organization-invitation.repository";
import { TenantMembershipRepository } from "../../../tenants/application/repositories/tenant-membership.repository";
import { TenantRepository } from "../../../tenants/application/repositories/tenant.repository";
import { UserRepository } from "../../../users/application/repositories/user.repository";
import { OrganizationInvitation } from "../../domain/entities/organization-invitation.entity";

/**
 * Unit tests for SyncOrganizationUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or Clerk SDK imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - Repositories and the identity-provider gateway are mocked entirely.
 *
 * Security invariants covered:
 * - The email that decides invitation redemption comes from the identity
 *   provider, never from the caller.
 * - A REMOVED membership is not silently restored by re-syncing.
 */

const tenant = {
  id: "tenant_A",
  clerkOrgId: "org_2abc",
  name: "Ayala Corporation",
  createdAt: new Date("2026-05-01T00:00:00.000Z"),
  updatedAt: new Date("2026-06-04T10:00:00.000Z"),
};

const user = {
  id: "user_1",
  clerkUserId: "user_2abc",
  email: "maria@example.com",
  firstName: "Maria",
  lastName: "Santos",
  createdAt: new Date("2026-05-01T00:00:00.000Z"),
  updatedAt: new Date("2026-05-01T00:00:00.000Z"),
};

const invitation: OrganizationInvitation = {
  id: "invite_1",
  tenantId: "tenant_A",
  email: "maria@example.com",
  role: "PROPERTY_MANAGER",
  status: "PENDING",
  invitedByClerkUserId: "user_owner",
  clerkInvitationId: "orginv_1",
  expiresAt: new Date("2026-09-05T12:00:00.000Z"),
  acceptedAt: null,
  createdAt: new Date("2026-08-29T12:00:00.000Z"),
  updatedAt: new Date("2026-08-29T12:00:00.000Z"),
};

const input = {
  clerkOrgId: "org_2abc",
  name: "Ayala Corporation",
  clerkUserId: "user_2abc",
};

describe("SyncOrganizationUseCase", () => {
  const mockTenants: TenantRepository = {
    findById: jest.fn(),
    findByClerkOrgId: jest.fn(),
    create: jest.fn(),
    updateName: jest.fn(),
  };

  const mockUsers: UserRepository = {
    findById: jest.fn(),
    findByClerkUserId: jest.fn(),
    create: jest.fn(),
    updateBasicProfile: jest.fn(),
  };

  const mockMemberships: TenantMembershipRepository = {
    findMembership: jest.fn(),
    findActiveRoleByClerkUserId: jest.fn(),
    findByIdForTenant: jest.fn(),
    create: jest.fn(),
    reactivate: jest.fn(),
    markRemoved: jest.fn(),
    updateRole: jest.fn(),
    findUserTenants: jest.fn(),
    findTenantUsers: jest.fn(),
    findActiveMembersWithUser: jest.fn(),
    countActiveByRole: jest.fn(),
    countActive: jest.fn(),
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

  let useCase: SyncOrganizationUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    (mockTenants.findByClerkOrgId as jest.Mock).mockResolvedValue(tenant);
    (mockUsers.findByClerkUserId as jest.Mock).mockResolvedValue(user);
    (mockMemberships.findMembership as jest.Mock).mockResolvedValue(null);
    (mockMemberships.countActiveByRole as jest.Mock).mockResolvedValue(1);
    (
      mockInvitations.findRedeemablePendingByEmail as jest.Mock
    ).mockResolvedValue(null);
    (mockIdentityProvider.getUserProfile as jest.Mock).mockResolvedValue({
      email: "maria@example.com",
      firstName: "Maria",
      lastName: "Santos",
    });

    useCase = new SyncOrganizationUseCase(
      mockTenants,
      mockUsers,
      mockMemberships,
      mockInvitations,
      mockIdentityProvider,
    );
  });

  it("returns the existing tenant unchanged when the name already matches", async () => {
    await expect(useCase.execute(input)).resolves.toEqual(tenant);
    expect(mockTenants.create).not.toHaveBeenCalled();
    expect(mockTenants.updateName).not.toHaveBeenCalled();
  });

  it("renames the tenant when the Clerk org name has changed", async () => {
    (mockTenants.updateName as jest.Mock).mockResolvedValueOnce({
      ...tenant,
      name: "Ayala Land",
    });

    await useCase.execute({ ...input, name: "Ayala Land" });

    expect(mockTenants.updateName).toHaveBeenCalledWith(
      "tenant_A",
      "Ayala Land",
    );
  });

  it("creates the tenant on first sync", async () => {
    (mockTenants.findByClerkOrgId as jest.Mock).mockResolvedValueOnce(null);
    (mockTenants.create as jest.Mock).mockResolvedValueOnce(tenant);

    await useCase.execute(input);

    expect(mockTenants.create).toHaveBeenCalledWith({
      clerkOrgId: "org_2abc",
      name: "Ayala Corporation",
    });
  });

  it("creates the User row from the identity provider's profile", async () => {
    (mockUsers.findByClerkUserId as jest.Mock).mockResolvedValueOnce(null);
    (mockUsers.create as jest.Mock).mockResolvedValueOnce(user);

    await useCase.execute(input);

    expect(mockUsers.create).toHaveBeenCalledWith({
      clerkUserId: "user_2abc",
      email: "maria@example.com",
      firstName: "Maria",
      lastName: "Santos",
    });
  });

  it("makes the first member of an organization its OWNER", async () => {
    (mockMemberships.countActiveByRole as jest.Mock).mockResolvedValueOnce(0);

    await useCase.execute(input);

    expect(mockMemberships.create).toHaveBeenCalledWith({
      userId: "user_1",
      tenantId: "tenant_A",
      role: "OWNER",
    });
  });

  it("gives a later joiner STAFF when no invitation matches", async () => {
    await useCase.execute(input);

    expect(mockMemberships.create).toHaveBeenCalledWith({
      userId: "user_1",
      tenantId: "tenant_A",
      role: "STAFF",
    });
  });

  it("redeems a matching invitation and grants its role", async () => {
    (
      mockInvitations.findRedeemablePendingByEmail as jest.Mock
    ).mockResolvedValueOnce(invitation);

    await useCase.execute(input);

    expect(mockInvitations.updateStatus).toHaveBeenCalledWith(
      "invite_1",
      "tenant_A",
      "ACCEPTED",
    );
    expect(mockMemberships.create).toHaveBeenCalledWith({
      userId: "user_1",
      tenantId: "tenant_A",
      role: "PROPERTY_MANAGER",
    });
  });

  // The email decides which invitation is redeemed, so it must be the verified
  // one from the identity provider — a caller-supplied address would let someone
  // claim a colleague's invitation.
  it("matches invitations on the identity provider's email, not the request", async () => {
    await useCase.execute(input);

    expect(
      mockInvitations.findRedeemablePendingByEmail,
    ).toHaveBeenCalledWith("tenant_A", "maria@example.com", expect.any(Date));
    expect(mockIdentityProvider.getUserProfile).toHaveBeenCalledWith(
      "user_2abc",
    );
  });

  it("leaves an existing membership untouched", async () => {
    (mockMemberships.findMembership as jest.Mock).mockResolvedValueOnce({
      id: "membership_1",
      userId: "user_1",
      tenantId: "tenant_A",
      role: "ADMIN",
      status: "ACTIVE",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await useCase.execute(input);

    expect(mockMemberships.create).not.toHaveBeenCalled();
  });

  // Otherwise removing someone would be undone the next time they signed in.
  it("does not restore a membership that was marked REMOVED", async () => {
    (mockMemberships.findMembership as jest.Mock).mockResolvedValueOnce({
      id: "membership_1",
      userId: "user_1",
      tenantId: "tenant_A",
      role: "STAFF",
      status: "REMOVED",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await useCase.execute(input);

    expect(mockMemberships.create).not.toHaveBeenCalled();
    expect(mockMemberships.reactivate).not.toHaveBeenCalled();
  });

  it("skips invitation matching when the provider has no email on file", async () => {
    (mockIdentityProvider.getUserProfile as jest.Mock).mockResolvedValueOnce({
      email: null,
      firstName: null,
      lastName: null,
    });

    await useCase.execute(input);

    expect(
      mockInvitations.findRedeemablePendingByEmail,
    ).not.toHaveBeenCalled();
  });
});
