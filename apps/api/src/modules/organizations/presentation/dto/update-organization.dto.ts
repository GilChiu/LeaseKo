import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

/**
 * UpdateOrganizationDto — validated request body for PATCH /organizations/me.
 *
 * Security rules (NON-NEGOTIABLE):
 * - tenantId MUST NOT be present in this DTO — the organization updated is
 *   always the caller's own, resolved from the verified Clerk JWT context.
 * - clerkOrgId is not updatable; Clerk owns organization identity.
 * - The global ValidationPipe (forbidNonWhitelisted: true) rejects any field not
 *   declared here.
 */
export class UpdateOrganizationDto {
  @ApiProperty({ example: "Ayala Corporation", maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;
}
