import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Post,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { UserOnly } from "../../../common/decorators/user-only.decorator";
import { IRequestContext } from "../../../common/types/request-context.type";
import { SyncOrganizationUseCase } from "../application/use-cases/sync-organization.use-case";
import { SyncOrganizationDto } from "./dto/sync-organization.dto";

/**
 * OrganizationSyncController — reconciles a Clerk organization session into
 * local Tenant, User, and TenantMembership records.
 *
 * Mounted at /tenants to keep the route the frontend already calls; the
 * behaviour belongs to organization administration, hence its home here.
 */
@ApiTags("Organizations")
@ApiBearerAuth()
@Controller("tenants")
export class OrganizationSyncController {
  constructor(private readonly syncOrganization: SyncOrganizationUseCase) {}

  @Post("sync")
  @UserOnly()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Upsert the Tenant record for the active Clerk organisation",
    description:
      "Creates or updates the Tenant row that backs the authenticated user's active Clerk org, " +
      "provisions their User record, and ensures they hold an organization membership — " +
      "redeeming a pending invitation when one matches their verified email address. " +
      "Must be called after org creation or switching so downstream FK references resolve correctly. " +
      "Does not require an existing Tenant row — uses @UserOnly() to allow pre-registration calls.",
  })
  @ApiOkResponse({ schema: { example: { id: "uuid-..." } } })
  async syncTenant(
    @CurrentUser() user: IRequestContext,
    @Body() dto: SyncOrganizationDto,
  ): Promise<{ id: string }> {
    if (!user.clerkOrgId) {
      throw new ForbiddenException("No active organisation context");
    }
    const tenant = await this.syncOrganization.execute({
      clerkOrgId: user.clerkOrgId,
      name: dto.name,
      clerkUserId: user.userId,
    });
    return { id: tenant.id };
  }
}
