import { NotFoundException } from "@nestjs/common";
import { GetOrganizationUseCase } from "./get-organization.use-case";
import { TenantRepository } from "../../../tenants/application/repositories/tenant.repository";

/**
 * Unit tests for GetOrganizationUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or database imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - TenantRepository is mocked entirely.
 */

const organization = {
  id: "tenant_A",
  clerkOrgId: "org_2abc",
  name: "Ayala Corporation",
  createdAt: new Date("2026-05-01T00:00:00.000Z"),
  updatedAt: new Date("2026-06-04T10:00:00.000Z"),
};

describe("GetOrganizationUseCase", () => {
  const mockRepo: TenantRepository = {
    findById: jest.fn(),
    findByClerkOrgId: jest.fn(),
    create: jest.fn(),
    updateName: jest.fn(),
  };

  let useCase: GetOrganizationUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new GetOrganizationUseCase(mockRepo);
  });

  it("returns the organization for the caller's tenant", async () => {
    (mockRepo.findById as jest.Mock).mockResolvedValueOnce(organization);

    await expect(useCase.execute({ tenantId: "tenant_A" })).resolves.toEqual(
      organization,
    );
  });

  // The lookup key is the caller's own tenantId — never a client-supplied id.
  it("looks the organization up by the tenantId it was given", async () => {
    (mockRepo.findById as jest.Mock).mockResolvedValueOnce(organization);

    await useCase.execute({ tenantId: "tenant_A" });

    expect(mockRepo.findById).toHaveBeenCalledWith("tenant_A");
    expect(mockRepo.findById).toHaveBeenCalledTimes(1);
  });

  it("throws NotFoundException when the tenant has no organization record", async () => {
    (mockRepo.findById as jest.Mock).mockResolvedValueOnce(null);

    await expect(useCase.execute({ tenantId: "tenant_A" })).rejects.toThrow(
      NotFoundException,
    );
  });

  it("propagates unexpected repository errors without swallowing them", async () => {
    const repoError = new Error("DB connection failed");
    (mockRepo.findById as jest.Mock).mockRejectedValueOnce(repoError);

    await expect(useCase.execute({ tenantId: "tenant_A" })).rejects.toBe(
      repoError,
    );
  });
});
