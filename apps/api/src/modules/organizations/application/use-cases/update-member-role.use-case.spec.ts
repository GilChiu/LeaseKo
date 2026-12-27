import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { UpdateMemberRoleUseCase } from "./update-member-role.use-case";
import {
  TenantMembershipRecord,
  TenantMembershipRepository,
  TenantMembershipWithUser,
} from "../../../tenants/application/repositories/tenant-membership.repository";

/**
 * Unit tests for UpdateMemberRoleUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or database imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - TenantMembershipRepository is mocked entirely.
 *
 * Security invariants covered:
 * - Cross-tenant and non-existent memberships both surface as 404.
 * - A member cannot change the role of someone who outranks them.
 * - A member cannot grant a role above their own.
 * - The last ACTIVE OWNER cannot be demoted.
 */

function membership(
  overrides: Partial<TenantMembershipRecord> = {},
): TenantMembershipRecord {
  return {
    id: "membership_1",
    userId: "user_1",
    tenantId: "tenant_A",
    role: "STAFF",
    status: "ACTIVE",
    createdAt: new Date("2026-05-01T00:00:00.000Z"),
    updatedAt: new Date("2026-06-04T10:00:00.000Z"),
    ...overrides,
  };
}

function membershipWithUser(
  overrides: Partial<TenantMembershipWithUser> = {},
): TenantMembershipWithUser {
  return {
    ...membership(),
    user: {
      id: "user_1",
      clerkUserId: "clerk_user_1",
      email: "member@example.com",
      firstName: "Jane",
      lastName: "Doe",
    },
    ...overrides,
  };
}

describe("UpdateMemberRoleUseCase", () => {
  const mockRepo: TenantMembershipRepository = {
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

  let useCase: UpdateMemberRoleUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new UpdateMemberRoleUseCase(mockRepo);
  });

  it("updates an ACTIVE lower-ranked member's role", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "STAFF" }),
    );
    (mockRepo.updateRole as jest.Mock).mockResolvedValueOnce(
      membershipWithUser({ role: "PROPERTY_MANAGER" }),
    );

    const result = await useCase.execute({
      membershipId: "membership_1",
      tenantId: "tenant_A",
      actorRole: "ADMIN",
      newRole: "PROPERTY_MANAGER",
    });

    expect(mockRepo.updateRole).toHaveBeenCalledWith(
      "membership_1",
      "tenant_A",
      "PROPERTY_MANAGER",
    );
    expect(mockRepo.updateRole).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      id: "membership_1",
      userId: "user_1",
      clerkUserId: "clerk_user_1",
      email: "member@example.com",
      firstName: "Jane",
      lastName: "Doe",
      role: "PROPERTY_MANAGER",
      joinedAt: membership().createdAt,
    });
  });

  it("scopes the lookup to the caller's tenant", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership(),
    );
    (mockRepo.updateRole as jest.Mock).mockResolvedValueOnce(
      membershipWithUser(),
    );

    await useCase.execute({
      membershipId: "membership_1",
      tenantId: "tenant_A",
      actorRole: "ADMIN",
      newRole: "STAFF",
    });

    expect(mockRepo.findByIdForTenant).toHaveBeenCalledWith(
      "membership_1",
      "tenant_A",
    );
  });

  it("throws NotFoundException when the membership does not exist", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(null);

    await expect(
      useCase.execute({
        membershipId: "missing",
        tenantId: "tenant_A",
        actorRole: "OWNER",
        newRole: "ADMIN",
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mockRepo.updateRole).not.toHaveBeenCalled();
  });

  // Same code path as above — documented separately because the repository
  // deliberately makes a cross-tenant membership indistinguishable from a
  // missing one, so neither leaks the existence of another org's data.
  it("throws NotFoundException for a membership in another organization", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(null);

    await expect(
      useCase.execute({
        membershipId: "membership_of_tenant_B",
        tenantId: "tenant_A",
        actorRole: "OWNER",
        newRole: "ADMIN",
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it("throws NotFoundException when the member was already removed", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ status: "REMOVED" }),
    );

    await expect(
      useCase.execute({
        membershipId: "membership_1",
        tenantId: "tenant_A",
        actorRole: "OWNER",
        newRole: "ADMIN",
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mockRepo.updateRole).not.toHaveBeenCalled();
  });

  it("forbids an ADMIN from changing an OWNER's role", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "OWNER" }),
    );

    await expect(
      useCase.execute({
        membershipId: "membership_1",
        tenantId: "tenant_A",
        actorRole: "ADMIN",
        newRole: "STAFF",
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(mockRepo.updateRole).not.toHaveBeenCalled();
  });

  it("forbids an ADMIN from granting the OWNER role", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "STAFF" }),
    );

    await expect(
      useCase.execute({
        membershipId: "membership_1",
        tenantId: "tenant_A",
        actorRole: "ADMIN",
        newRole: "OWNER",
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(mockRepo.updateRole).not.toHaveBeenCalled();
  });

  it("lets an OWNER demote another OWNER while one remains", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "OWNER" }),
    );
    (mockRepo.countActiveByRole as jest.Mock).mockResolvedValueOnce(2);
    (mockRepo.updateRole as jest.Mock).mockResolvedValueOnce(
      membershipWithUser({ role: "ADMIN" }),
    );

    await useCase.execute({
      membershipId: "membership_1",
      tenantId: "tenant_A",
      actorRole: "OWNER",
      newRole: "ADMIN",
    });

    expect(mockRepo.updateRole).toHaveBeenCalledTimes(1);
  });

  it("refuses to demote the last OWNER", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "OWNER" }),
    );
    (mockRepo.countActiveByRole as jest.Mock).mockResolvedValueOnce(1);

    await expect(
      useCase.execute({
        membershipId: "membership_1",
        tenantId: "tenant_A",
        actorRole: "OWNER",
        newRole: "ADMIN",
      }),
    ).rejects.toThrow(ConflictException);
    expect(mockRepo.updateRole).not.toHaveBeenCalled();
  });

  it("allows re-assigning the same role to the last OWNER without a conflict check", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "OWNER" }),
    );
    (mockRepo.updateRole as jest.Mock).mockResolvedValueOnce(
      membershipWithUser({ role: "OWNER" }),
    );

    await useCase.execute({
      membershipId: "membership_1",
      tenantId: "tenant_A",
      actorRole: "OWNER",
      newRole: "OWNER",
    });

    expect(mockRepo.countActiveByRole).not.toHaveBeenCalled();
    expect(mockRepo.updateRole).toHaveBeenCalledTimes(1);
  });

  it("propagates unexpected repository errors without swallowing them", async () => {
    const repoError = new Error("DB connection failed");
    (mockRepo.findByIdForTenant as jest.Mock).mockRejectedValueOnce(repoError);

    await expect(
      useCase.execute({
        membershipId: "membership_1",
        tenantId: "tenant_A",
        actorRole: "OWNER",
        newRole: "ADMIN",
      }),
    ).rejects.toBe(repoError);
  });
});
