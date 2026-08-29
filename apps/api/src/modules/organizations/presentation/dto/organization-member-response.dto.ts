import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ORGANIZATION_ROLES,
  OrganizationRole,
} from "../../../../common/types/organization-role.type";
import { OrganizationMember } from "../../domain/entities/organization-member.entity";

/**
 * OrganizationMemberResponseDto — response shape for organization member endpoints.
 *
 * Exposes the membership id (the handle used by DELETE /organizations/members/:id)
 * alongside the identity fields needed to render a member list.
 */
export class OrganizationMemberResponseDto {
  @ApiProperty({ example: "uuid-v4-here", description: "Membership identifier" })
  id!: string;

  @ApiProperty({ example: "uuid-v4-here", description: "Internal user identifier" })
  userId!: string;

  @ApiPropertyOptional({ example: "manager@example.com", nullable: true })
  email!: string | null;

  @ApiPropertyOptional({ example: "Maria", nullable: true })
  firstName!: string | null;

  @ApiPropertyOptional({ example: "Santos", nullable: true })
  lastName!: string | null;

  @ApiProperty({ enum: ORGANIZATION_ROLES, example: "PROPERTY_MANAGER" })
  role!: OrganizationRole;

  @ApiProperty({ example: "2026-05-09T12:00:00.000Z" })
  joinedAt!: Date;

  static fromDomain(
    member: OrganizationMember,
  ): OrganizationMemberResponseDto {
    const dto = new OrganizationMemberResponseDto();
    dto.id = member.id;
    dto.userId = member.userId;
    dto.email = member.email;
    dto.firstName = member.firstName;
    dto.lastName = member.lastName;
    dto.role = member.role;
    dto.joinedAt = member.joinedAt;
    return dto;
  }
}
