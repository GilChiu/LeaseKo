import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../../database/prisma/prisma.service";
import {
  CreateOrganizationInvitationInput,
  OrganizationInvitationRepository,
} from "../../application/repositories/organization-invitation.repository";
import {
  InvitationStatus,
  OrganizationInvitation,
} from "../../domain/entities/organization-invitation.entity";

/**
 * PrismaOrganizationInvitationRepository — infrastructure implementation of
 * OrganizationInvitationRepository.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This class is the ONLY place where PrismaService may be used for
 *   OrganizationInvitation data.
 * - Application layer MUST inject via ORGANIZATION_INVITATION_REPOSITORY.
 *
 * Every query carries a tenantId filter, and updateStatus uses updateMany with a
 * compound { id, tenantId } filter so an invitation owned by another
 * organization reports as "not found" rather than being modified.
 */
@Injectable()
export class PrismaOrganizationInvitationRepository
  implements OrganizationInvitationRepository
{
  constructor(private readonly prisma: PrismaService) {}

  async findRedeemablePendingByEmail(
    tenantId: string,
    email: string,
    now: Date,
  ): Promise<OrganizationInvitation | null> {
    return this.prisma.organizationInvitation.findFirst({
      where: {
        tenantId,
        email: { equals: email, mode: "insensitive" },
        status: "PENDING",
        expiresAt: { gt: now },
      },
    });
  }

  async create(
    input: CreateOrganizationInvitationInput,
  ): Promise<OrganizationInvitation> {
    return this.prisma.organizationInvitation.create({ data: input });
  }

  async updateStatus(
    id: string,
    tenantId: string,
    status: InvitationStatus,
  ): Promise<OrganizationInvitation | null> {
    const { count } = await this.prisma.organizationInvitation.updateMany({
      where: { id, tenantId },
      data: {
        status,
        acceptedAt: status === "ACCEPTED" ? new Date() : undefined,
      },
    });
    if (count === 0) {
      return null;
    }
    return this.prisma.organizationInvitation.findFirst({
      where: { id, tenantId },
    });
  }
}
