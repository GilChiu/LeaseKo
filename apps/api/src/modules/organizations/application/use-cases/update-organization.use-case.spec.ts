import { NotFoundException } from "@nestjs/common";
import { UpdateOrganizationUseCase } from "./update-organization.use-case";
import { TenantRepository } from "../../../tenants/application/repositories/tenant.repository";

/**
 * Unit tests for UpdateOrganizationUseCase.
 *
 * Architecture rules enforced by this test suite:
 * - No PrismaService, @prisma/client, or database imports.
 * - No NestJS TestingModule — direct class instantiation.
 * - TenantRepository is mocked entirely.
 */

const renamed = {
  id: "tenant_A",
  clerkOrgId: "org_2abc",
  name: "Ayala Land",
  createdAt: new Date("2026-05-01T00:00:00.000Z"),
  updatedAt: new Date("2026-06-04T10:00:00.000Z"),
};

describe("UpdateOrganizationUseCase", () => {
  const mockRepo: TenantRepository = {
    findById: jest.fn(),
    findByClerkOrgId: jest.fn(),
    create: jest.fn(),
    updateName: jest.fn(),
  };

  let useCase: UpdateOrganizationUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new UpdateOrganizationUseCase(mockRepo);
  });

  it("returns the renamed organization", async () => {
    (mockRepo.updateName as jest.Mock).mockResolvedValueOnce(renamed);

    await expect(
      useCase.execute({ tenantId: "tenant_A", name: "Ayala Land" }),
    ).resolves.toEqual(renamed);
  });

  // The update targets the caller's own tenantId, so no other org is reachable.
  it("updates the tenant it was given and nothing else", async () => {
    (mockRepo.updateName as jest.Mock).mockResolvedValueOnce(renamed);

    await useCase.execute({ tenantId: "tenant_A", name: "Ayala Land" });

    expect(mockRepo.updateName).toHaveBeenCalledWith("tenant_A", "Ayala Land");
    expect(mockRepo.updateName).toHaveBeenCalledTimes(1);
    expect(mockRepo.create).not.toHaveBeenCalled();
  });

  it("throws NotFoundException when the tenant has no organization record", async () => {
    (mockRepo.updateName as jest.Mock).mockResolvedValueOnce(null);

    await expect(
      useCase.execute({ tenantId: "tenant_A", name: "Ayala Land" }),
    ).rejects.toThrow(NotFoundException);
  });

  it("propagates unexpected repository errors without swallowing them", async () => {
    const repoError = new Error("DB connection failed");
    (mockRepo.updateName as jest.Mock).mockRejectedValueOnce(repoError);

    await expect(
      useCase.execute({ tenantId: "tenant_A", name: "Ayala Land" }),
    ).rejects.toBe(repoError);
  });
});
