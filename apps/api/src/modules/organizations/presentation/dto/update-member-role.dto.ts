import { ApiProperty } from "@nestjs/swagger";
import { IsIn } from "class-validator";
import {
  ORGANIZATION_ROLES,
  OrganizationRole,
} from "../../../../common/types/organization-role.type";

/**
 * UpdateMemberRoleDto — validated request body for
 * PATCH /organizations/members/:id/role.
 *
 * Security rules (NON-NEGOTIABLE):
 * - tenantId MUST NOT be present — the target membership is always resolved
 *   within the caller's own organization, from the verified Clerk JWT context.
 * - A valid role here is still not sufficient: the use case rejects granting a
 *   role above the caller's own, and rejects acting on a member who outranks
 *   the caller, so this DTO cannot be used to escalate privileges.
 */
export class UpdateMemberRoleDto {
  @ApiProperty({
    enum: ORGANIZATION_ROLES,
    example: "PROPERTY_MANAGER",
    description: "Role to assign. Cannot exceed the caller's own role.",
  })
  @IsIn(ORGANIZATION_ROLES as readonly string[])
  role!: OrganizationRole;
}
