import { Injectable } from "@nestjs/common";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import { PrismaService } from "../../../../database/prisma/prisma.service";
import { OrganizationRole } from "../../../../common/types/organization-role.type";
import {
  CreateTenantMembershipInput,
  TenantMembershipRecord,
  TenantMembershipRepository,
  TenantMembershipWithUser,
} from "../../application/repositories/tenant-membership.repository";

/**
 * PrismaTenantMembershipRepository — infrastructure implementation of TenantMembershipRepository.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This class is the ONLY place where PrismaService may be used for TenantMembership data.
 * - Application layer (use cases) MUST inject via TENANT_MEMBERSHIP_REPOSITORY token.
 * - Controllers MUST NOT inject this class directly.
 *
 * The @@unique([userId, tenantId]) constraint on TenantMembership is exposed by
 * Prisma as the compound key `userId_tenantId` in findUnique where clauses.
 *
 * Mutations by membership id use updateMany with a compound { id, tenantId } filter
 * so a membership owned by another organization reports as "not found" (count 0)
 * rather than being modified.
 *
 * Error normalization:
 * - P2002 (unique constraint violation on [userId, tenantId]) → throws descriptive Error
 */
@Injectable()
export class PrismaTenantMembershipRepository
  implements TenantMembershipRepository
{
  constructor(private readonly prisma: PrismaService) {}

  async findMembership(
    userId: string,
    tenantId: string,
  ): Promise<TenantMembershipRecord | null> {
    return this.prisma.tenantMembership.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
    });
  }

  async findActiveRoleByClerkUserId(
    clerkUserId: string,
    tenantId: string,
  ): Promise<OrganizationRole | null> {
    const membership = await this.prisma.tenantMembership.findFirst({
      where: { tenantId, status: "ACTIVE", user: { clerkUserId } },
      select: { role: true },
    });
    return membership?.role ?? null;
  }

  async findByIdForTenant(
    id: string,
    tenantId: string,
  ): Promise<TenantMembershipRecord | null> {
    return this.prisma.tenantMembership.findFirst({ where: { id, tenantId } });
  }

  async create(
    input: CreateTenantMembershipInput,
  ): Promise<TenantMembershipRecord> {
    try {
      return await this.prisma.tenantMembership.create({
        data: {
          userId: input.userId,
          tenantId: input.tenantId,
          role: input.role ?? "STAFF",
        },
      });
    } catch (e) {
      if (e instanceof PrismaClientKnownRequestError && e.code === "P2002") {
        throw new Error(
          `Membership already exists for userId=${input.userId} tenantId=${input.tenantId}`,
        );
      }
      throw e;
    }
  }

  async reactivate(
    id: string,
    tenantId: string,
    role: OrganizationRole,
  ): Promise<TenantMembershipRecord | null> {
    const { count } = await this.prisma.tenantMembership.updateMany({
      where: { id, tenantId },
      data: { status: "ACTIVE", role },
    });
    if (count === 0) {
      return null;
    }
    return this.prisma.tenantMembership.findFirst({ where: { id, tenantId } });
  }

  async markRemoved(
    id: string,
    tenantId: string,
  ): Promise<TenantMembershipRecord | null> {
    const { count } = await this.prisma.tenantMembership.updateMany({
      where: { id, tenantId },
      data: { status: "REMOVED" },
    });
    if (count === 0) {
      return null;
    }
    return this.prisma.tenantMembership.findFirst({ where: { id, tenantId } });
  }

  async updateRole(
    id: string,
    tenantId: string,
    role: OrganizationRole,
  ): Promise<TenantMembershipWithUser | null> {
    const { count } = await this.prisma.tenantMembership.updateMany({
      where: { id, tenantId },
      data: { role },
    });
    if (count === 0) {
      return null;
    }
    return this.prisma.tenantMembership.findFirst({
      where: { id, tenantId },
      include: {
        user: {
          select: {
            id: true,
            clerkUserId: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  async findUserTenants(userId: string): Promise<TenantMembershipRecord[]> {
    return this.prisma.tenantMembership.findMany({ where: { userId } });
  }

  async findTenantUsers(tenantId: string): Promise<TenantMembershipRecord[]> {
    return this.prisma.tenantMembership.findMany({ where: { tenantId } });
  }

  async findActiveMembersWithUser(
    tenantId: string,
  ): Promise<TenantMembershipWithUser[]> {
    return this.prisma.tenantMembership.findMany({
      where: { tenantId, status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
      include: {
        user: {
          select: {
            id: true,
            clerkUserId: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });
  }

  async countActiveByRole(
    tenantId: string,
    role: OrganizationRole,
  ): Promise<number> {
    return this.prisma.tenantMembership.count({
      where: { tenantId, role, status: "ACTIVE" },
    });
  }

  async countActive(tenantId: string): Promise<number> {
    return this.prisma.tenantMembership.count({
      where: { tenantId, status: "ACTIVE" },
    });
  }
}
