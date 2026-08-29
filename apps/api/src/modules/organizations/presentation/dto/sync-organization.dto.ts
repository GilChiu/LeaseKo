import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

/**
 * SyncOrganizationDto — validated request body for POST /tenants/sync.
 *
 * Security rules (NON-NEGOTIABLE):
 * - Carries only the org display name. The caller's identity, organization, and
 *   email address all come from the verified Clerk session — never from here.
 */
export class SyncOrganizationDto {
  @ApiProperty({ example: "Ayala Corporation" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;
}
