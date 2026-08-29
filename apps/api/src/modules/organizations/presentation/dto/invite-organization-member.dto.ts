import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsIn, MaxLength } from "class-validator";
import {
  ORGANIZATION_ROLES,
  OrganizationRole,
} from "../../../../common/types/organization-role.type";

/**
 * InviteOrganizationMemberDto — validated request body for
 * POST /organizations/members/invite.
 *
 * Security rules (NON-NEGOTIABLE):
 * - tenantId MUST NOT be present — the invitation is always written to the
 *   caller's own organization, resolved from the verified Clerk JWT context.
 * - A valid role here is still not sufficient: the use case rejects any role
 *   above the inviter's own, so this DTO cannot be used to escalate privileges.
 */
export class InviteOrganizationMemberDto {
  @ApiProperty({ example: "new.manager@example.com", maxLength: 255 })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({
    enum: ORGANIZATION_ROLES,
    example: "PROPERTY_MANAGER",
    description:
      "Role to grant on acceptance. Cannot exceed the inviter's own role.",
  })
  @IsIn(ORGANIZATION_ROLES as readonly string[])
  role!: OrganizationRole;
}
