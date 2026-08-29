import { ApiProperty } from "@nestjs/swagger";
import {
  ORGANIZATION_ROLES,
  OrganizationRole,
} from "../../../../common/types/organization-role.type";
import {
  InvitationStatus,
  OrganizationInvitation,
} from "../../domain/entities/organization-invitation.entity";

/**
 * OrganizationInvitationResponseDto — response shape for invitation endpoints.
 *
 * clerkInvitationId is intentionally excluded: it is an internal correlation key
 * for the identity provider and of no use to API clients.
 */
export class OrganizationInvitationResponseDto {
  @ApiProperty({ example: "uuid-v4-here" })
  id!: string;

  @ApiProperty({ example: "new.manager@example.com" })
  email!: string;

  @ApiProperty({ enum: ORGANIZATION_ROLES, example: "PROPERTY_MANAGER" })
  role!: OrganizationRole;

  @ApiProperty({
    enum: ["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"],
    example: "PENDING",
  })
  status!: InvitationStatus;

  @ApiProperty({ example: "2026-09-05T12:00:00.000Z" })
  expiresAt!: Date;

  @ApiProperty({ example: "2026-08-29T12:00:00.000Z" })
  createdAt!: Date;

  static fromDomain(
    invitation: OrganizationInvitation,
  ): OrganizationInvitationResponseDto {
    const dto = new OrganizationInvitationResponseDto();
    dto.id = invitation.id;
    dto.email = invitation.email;
    dto.role = invitation.role;
    dto.status = invitation.status;
    dto.expiresAt = invitation.expiresAt;
    dto.createdAt = invitation.createdAt;
    return dto;
  }
}
