import { ApiProperty } from "@nestjs/swagger";
import { Organization } from "../../domain/entities/organization.entity";

/**
 * OrganizationResponseDto — response shape for organization endpoints.
 *
 * Maps the Organization domain entity to a response-safe object.
 * Does not expose Prisma types, raw DB internals, or Clerk JWT claims.
 */
export class OrganizationResponseDto {
  @ApiProperty({ example: "uuid-v4-here" })
  id!: string;

  @ApiProperty({ example: "org_2abc123xyz" })
  clerkOrgId!: string;

  @ApiProperty({ example: "Ayala Corporation" })
  name!: string;

  @ApiProperty({ example: "2026-05-09T12:00:00.000Z" })
  createdAt!: Date;

  @ApiProperty({ example: "2026-05-09T12:00:00.000Z" })
  updatedAt!: Date;

  static fromDomain(organization: Organization): OrganizationResponseDto {
    const dto = new OrganizationResponseDto();
    dto.id = organization.id;
    dto.clerkOrgId = organization.clerkOrgId;
    dto.name = organization.name;
    dto.createdAt = organization.createdAt;
    dto.updatedAt = organization.updatedAt;
    return dto;
  }
}
