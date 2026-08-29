import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { CurrentTenant } from "../../../common/decorators/current-tenant.decorator";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequiresOrgRole } from "../../../common/decorators/requires-org-role.decorator";
import { RequiresPermission } from "../../../common/decorators/requires-permission.decorator";
import { RequiresTenant } from "../../../common/decorators/requires-tenant.decorator";
import { IRequestContext } from "../../../common/types/request-context.type";
import { OrganizationRole } from "../../../common/types/organization-role.type";
import { ErrorResponseDto } from "../../../shared/dto/error-response.dto";
import { GetOrganizationUseCase } from "../application/use-cases/get-organization.use-case";
import { InviteOrganizationMemberUseCase } from "../application/use-cases/invite-organization-member.use-case";
import { ListOrganizationMembersUseCase } from "../application/use-cases/list-organization-members.use-case";
import { RemoveOrganizationMemberUseCase } from "../application/use-cases/remove-organization-member.use-case";
import { UpdateMemberRoleUseCase } from "../application/use-cases/update-member-role.use-case";
import { UpdateOrganizationUseCase } from "../application/use-cases/update-organization.use-case";
import { InviteOrganizationMemberDto } from "./dto/invite-organization-member.dto";
import { OrganizationInvitationResponseDto } from "./dto/organization-invitation-response.dto";
import { OrganizationMemberResponseDto } from "./dto/organization-member-response.dto";
import { OrganizationResponseDto } from "./dto/organization-response.dto";
import { UpdateMemberRoleDto } from "./dto/update-member-role.dto";
import { UpdateOrganizationDto } from "./dto/update-organization.dto";

/**
 * OrganizationsController — thin HTTP adapter for organization administration.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT use PrismaService.
 * - MUST NOT parse JWT or read tenantId from request body/query/header.
 * - MUST NOT contain business logic — delegates entirely to use cases.
 * - tenantId is extracted from verified request context via @CurrentTenant().
 *
 * Authorization: read routes are open to any member of the organization;
 * mutations require OWNER or ADMIN via @RequiresOrgRole(), or the equivalent
 * fine-grained permission via @RequiresPermission(). Both derive from the
 * caller's ACTIVE TenantMembership role, resolved by ClerkJwtGuard.
 */
@ApiTags("Organizations")
@ApiBearerAuth()
@Controller("organizations")
export class OrganizationsController {
  constructor(
    private readonly getOrganization: GetOrganizationUseCase,
    private readonly updateOrganization: UpdateOrganizationUseCase,
    private readonly listMembers: ListOrganizationMembersUseCase,
    private readonly inviteMember: InviteOrganizationMemberUseCase,
    private readonly removeMember: RemoveOrganizationMemberUseCase,
    private readonly updateMemberRole: UpdateMemberRoleUseCase,
  ) {}

  @Get("me")
  @HttpCode(HttpStatus.OK)
  @RequiresTenant()
  @ApiOperation({ summary: "Get the caller's own organization" })
  @ApiOkResponse({
    description: "The organization backing the active workspace.",
    type: OrganizationResponseDto,
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: "Missing or invalid Bearer token.",
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: "Authenticated but no active organization/tenant context.",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: "The active workspace has no organization record.",
  })
  @ApiInternalServerErrorResponse({
    type: ErrorResponseDto,
    description: "Unexpected server error.",
  })
  async findMine(
    @CurrentTenant() tenantId: string,
  ): Promise<OrganizationResponseDto> {
    const organization = await this.getOrganization.execute({ tenantId });
    return OrganizationResponseDto.fromDomain(organization);
  }

  @Patch("me")
  @HttpCode(HttpStatus.OK)
  @RequiresOrgRole("OWNER", "ADMIN")
  @ApiOperation({ summary: "Update the caller's own organization" })
  @ApiOkResponse({
    description: "The updated organization.",
    type: OrganizationResponseDto,
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: "Invalid request body.",
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: "Missing or invalid Bearer token.",
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: "Caller is not an owner or admin of the organization.",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: "The active workspace has no organization record.",
  })
  @ApiInternalServerErrorResponse({
    type: ErrorResponseDto,
    description: "Unexpected server error.",
  })
  async updateMine(
    @CurrentTenant() tenantId: string,
    @Body() dto: UpdateOrganizationDto,
  ): Promise<OrganizationResponseDto> {
    const organization = await this.updateOrganization.execute({
      tenantId,
      name: dto.name,
    });
    return OrganizationResponseDto.fromDomain(organization);
  }

  @Get("members")
  @HttpCode(HttpStatus.OK)
  @RequiresTenant()
  @ApiOperation({ summary: "List the active members of the organization" })
  @ApiOkResponse({
    description: "Active organization members, oldest membership first.",
    type: [OrganizationMemberResponseDto],
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: "Missing or invalid Bearer token.",
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: "Authenticated but no active organization/tenant context.",
  })
  @ApiInternalServerErrorResponse({
    type: ErrorResponseDto,
    description: "Unexpected server error.",
  })
  async members(
    @CurrentTenant() tenantId: string,
  ): Promise<OrganizationMemberResponseDto[]> {
    const members = await this.listMembers.execute({ tenantId });
    return members.map(OrganizationMemberResponseDto.fromDomain);
  }

  @Post("members/invite")
  @HttpCode(HttpStatus.CREATED)
  @RequiresOrgRole("OWNER", "ADMIN")
  @ApiOperation({
    summary: "Invite someone to join the organization as staff",
    description:
      "Registers the invitation with Clerk, which emails the recipient, then records it locally. " +
      "The granted role may not exceed the inviter's own role. Invitations expire after 7 days.",
  })
  @ApiCreatedResponse({
    description: "The invitation was sent and recorded.",
    type: OrganizationInvitationResponseDto,
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: "Invalid email address or role.",
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: "Missing or invalid Bearer token.",
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description:
      "Caller is not an owner or admin, or attempted to grant a role above their own.",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: "The active workspace has no organization record.",
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: "An invitation for this email address is already pending.",
  })
  @ApiInternalServerErrorResponse({
    type: ErrorResponseDto,
    description: "Unexpected server error.",
  })
  async invite(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: IRequestContext,
    @Body() dto: InviteOrganizationMemberDto,
  ): Promise<OrganizationInvitationResponseDto> {
    const invitation = await this.inviteMember.execute({
      tenantId,
      email: dto.email,
      role: dto.role,
      actorRole: requireOrgRole(user),
      actorClerkUserId: user.userId,
    });
    return OrganizationInvitationResponseDto.fromDomain(invitation);
  }

  @Delete("members/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequiresOrgRole("OWNER", "ADMIN")
  @ApiOperation({
    summary: "Remove a member from the organization",
    description:
      "Revokes the member's access. A member holding a higher role than the caller cannot be " +
      "removed, and the organization's last owner is always retained.",
  })
  @ApiParam({ name: "id", description: "Membership unique identifier" })
  @ApiNoContentResponse({ description: "The member was removed." })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: "Missing or invalid Bearer token.",
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description:
      "Caller is not an owner or admin, or the target outranks the caller.",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description:
      "Member not found, already removed, or belongs to a different organization.",
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: "Cannot remove the last owner of the organization.",
  })
  @ApiInternalServerErrorResponse({
    type: ErrorResponseDto,
    description: "Unexpected server error.",
  })
  async remove(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: IRequestContext,
    @Param("id") id: string,
  ): Promise<void> {
    await this.removeMember.execute({
      membershipId: id,
      tenantId,
      actorRole: requireOrgRole(user),
    });
  }

  @Patch("members/:id/role")
  @HttpCode(HttpStatus.OK)
  @RequiresPermission("organization:members:role:update")
  @ApiOperation({
    summary: "Change a member's organization role",
    description:
      "The caller must outrank (or equal) both the member's current role and the " +
      "requested role, so an ADMIN can neither touch an OWNER nor grant the OWNER " +
      "role. The organization's last owner cannot be demoted.",
  })
  @ApiParam({ name: "id", description: "Membership unique identifier" })
  @ApiOkResponse({
    description: "The member's role was updated.",
    type: OrganizationMemberResponseDto,
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: "Invalid role.",
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: "Missing or invalid Bearer token.",
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description:
      "Caller lacks the role-update permission, the target outranks the caller, " +
      "or the requested role exceeds the caller's own role.",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description:
      "Member not found, already removed, or belongs to a different organization.",
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: "Cannot demote the last owner of the organization.",
  })
  @ApiInternalServerErrorResponse({
    type: ErrorResponseDto,
    description: "Unexpected server error.",
  })
  async updateRole(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: IRequestContext,
    @Param("id") id: string,
    @Body() dto: UpdateMemberRoleDto,
  ): Promise<OrganizationMemberResponseDto> {
    const member = await this.updateMemberRole.execute({
      membershipId: id,
      tenantId,
      actorRole: requireOrgRole(user),
      newRole: dto.role,
    });
    return OrganizationMemberResponseDto.fromDomain(member);
  }
}

/**
 * @RequiresOrgRole() has already rejected the request unless orgRole is set, so
 * this only narrows the type — it never fires in practice.
 */
function requireOrgRole(user: IRequestContext): OrganizationRole {
  if (!user.orgRole) {
    throw new ForbiddenException();
  }
  return user.orgRole;
}
