import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { RemoveOrganizationMemberUseCase } from "./remove-organization-member.use-case";
import {
  TenantMembershipRecord,
  TenantMembershipRepository,
} from "../../../tenants/application/repositories/tenant-membership.repository";

/**
 * Unit tests for RemoveOrganizationMemberUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or database imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - TenantMembershipRepository is mocked entirely.
 *
 * Security invariants covered:
 * - Cross-tenant and non-existent memberships both surface as 404 (the
 *   repository merges them by filtering on { id, tenantId }).
 * - A member cannot remove someone who outranks them.
 * - The last ACTIVE OWNER cannot be removed.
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

describe("RemoveOrganizationMemberUseCase", () => {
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

  let useCase: RemoveOrganizationMemberUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new RemoveOrganizationMemberUseCase(mockRepo);
  });

  it("marks an ACTIVE lower-ranked member REMOVED", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership(),
    );

    await useCase.execute({
      membershipId: "membership_1",
      tenantId: "tenant_A",
      actorRole: "ADMIN",
    });

    expect(mockRepo.markRemoved).toHaveBeenCalledWith(
      "membership_1",
      "tenant_A",
    );
    expect(mockRepo.markRemoved).toHaveBeenCalledTimes(1);
  });

  it("scopes the lookup to the caller's tenant", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership(),
    );

    await useCase.execute({
      membershipId: "membership_1",
      tenantId: "tenant_A",
      actorRole: "ADMIN",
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
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mockRepo.markRemoved).not.toHaveBeenCalled();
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
      }),
    ).rejects.toThrow(NotFoundException);
    expect(mockRepo.markRemoved).not.toHaveBeenCalled();
  });

  it("forbids an ADMIN from removing an OWNER", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "OWNER" }),
    );

    await expect(
      useCase.execute({
        membershipId: "membership_1",
        tenantId: "tenant_A",
        actorRole: "ADMIN",
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(mockRepo.markRemoved).not.toHaveBeenCalled();
  });

  it("lets an OWNER remove another OWNER while one remains", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "OWNER" }),
    );
    (mockRepo.countActiveByRole as jest.Mock).mockResolvedValueOnce(2);

    await useCase.execute({
      membershipId: "membership_1",
      tenantId: "tenant_A",
      actorRole: "OWNER",
    });

    expect(mockRepo.markRemoved).toHaveBeenCalledTimes(1);
  });

  it("refuses to remove the last OWNER", async () => {
    (mockRepo.findByIdForTenant as jest.Mock).mockResolvedValueOnce(
      membership({ role: "OWNER" }),
    );
    (mockRepo.countActiveByRole as jest.Mock).mockResolvedValueOnce(1);

    await expect(
      useCase.execute({
        membershipId: "membership_1",
        tenantId: "tenant_A",
        actorRole: "OWNER",
      }),
    ).rejects.toThrow(ConflictException);
    expect(mockRepo.markRemoved).not.toHaveBeenCalled();
  });

  it("propagates unexpected repository errors without swallowing them", async () => {
    const repoError = new Error("DB connection failed");
    (mockRepo.findByIdForTenant as jest.Mock).mockRejectedValueOnce(repoError);

    await expect(
      useCase.execute({
        membershipId: "membership_1",
        tenantId: "tenant_A",
        actorRole: "OWNER",
      }),
    ).rejects.toBe(repoError);
  });
});
