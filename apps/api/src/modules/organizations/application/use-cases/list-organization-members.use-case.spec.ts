import { ListOrganizationMembersUseCase } from "./list-organization-members.use-case";
import {
  TenantMembershipRepository,
  TenantMembershipWithUser,
} from "../../../tenants/application/repositories/tenant-membership.repository";

/**
 * Unit tests for ListOrganizationMembersUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or database imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - TenantMembershipRepository is mocked entirely.
 *
 * Filtering out REMOVED memberships is the repository's job, so this suite
 * covers the mapping and the tenant scoping the use case is responsible for.
 */

function membershipRow(
  overrides: Partial<TenantMembershipWithUser> = {},
): TenantMembershipWithUser {
  return {
    id: "membership_1",
    userId: "user_1",
    tenantId: "tenant_A",
    role: "PROPERTY_MANAGER",
    status: "ACTIVE",
    createdAt: new Date("2026-05-01T00:00:00.000Z"),
    updatedAt: new Date("2026-06-04T10:00:00.000Z"),
    user: {
      id: "user_1",
      clerkUserId: "user_2abc",
      email: "maria@example.com",
      firstName: "Maria",
      lastName: "Santos",
    },
    ...overrides,
  };
}

describe("ListOrganizationMembersUseCase", () => {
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

  let useCase: ListOrganizationMembersUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new ListOrganizationMembersUseCase(mockRepo);
  });

  it("maps membership rows onto the OrganizationMember shape", async () => {
    (mockRepo.findActiveMembersWithUser as jest.Mock).mockResolvedValueOnce([
      membershipRow(),
    ]);

    await expect(useCase.execute({ tenantId: "tenant_A" })).resolves.toEqual([
      {
        id: "membership_1",
        userId: "user_1",
        clerkUserId: "user_2abc",
        email: "maria@example.com",
        firstName: "Maria",
        lastName: "Santos",
        role: "PROPERTY_MANAGER",
        joinedAt: new Date("2026-05-01T00:00:00.000Z"),
      },
    ]);
  });

  it("queries only the tenant it was given", async () => {
    (mockRepo.findActiveMembersWithUser as jest.Mock).mockResolvedValueOnce([]);

    await useCase.execute({ tenantId: "tenant_A" });

    expect(mockRepo.findActiveMembersWithUser).toHaveBeenCalledWith("tenant_A");
    expect(mockRepo.findActiveMembersWithUser).toHaveBeenCalledTimes(1);
  });

  it("returns an empty list when the organization has no active members", async () => {
    (mockRepo.findActiveMembersWithUser as jest.Mock).mockResolvedValueOnce([]);

    await expect(useCase.execute({ tenantId: "tenant_A" })).resolves.toEqual([]);
  });

  it("propagates unexpected repository errors without swallowing them", async () => {
    const repoError = new Error("DB connection failed");
    (mockRepo.findActiveMembersWithUser as jest.Mock).mockRejectedValueOnce(
      repoError,
    );

    await expect(useCase.execute({ tenantId: "tenant_A" })).rejects.toBe(
      repoError,
    );
  });
});
