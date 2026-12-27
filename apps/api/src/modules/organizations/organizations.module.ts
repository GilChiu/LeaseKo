import { Module } from "@nestjs/common";
import { BillingModule } from "../billing/billing.module";
import { TenantsModule } from "../tenants/tenants.module";
import { UsersModule } from "../users/users.module";
import { IDENTITY_PROVIDER_GATEWAY } from "./application/gateways/identity-provider.gateway";
import { ORGANIZATION_INVITATION_REPOSITORY } from "./application/repositories/organization-invitation.repository";
import { GetOrganizationUseCase } from "./application/use-cases/get-organization.use-case";
import { InviteOrganizationMemberUseCase } from "./application/use-cases/invite-organization-member.use-case";
import { ListOrganizationMembersUseCase } from "./application/use-cases/list-organization-members.use-case";
import { RemoveOrganizationMemberUseCase } from "./application/use-cases/remove-organization-member.use-case";
import { SyncOrganizationUseCase } from "./application/use-cases/sync-organization.use-case";
import { UpdateMemberRoleUseCase } from "./application/use-cases/update-member-role.use-case";
import { UpdateOrganizationUseCase } from "./application/use-cases/update-organization.use-case";
import { ClerkIdentityProviderGateway } from "./infrastructure/gateways/clerk-identity-provider.gateway";
import { PrismaOrganizationInvitationRepository } from "./infrastructure/repositories/prisma-organization-invitation.repository";
import { OrganizationSyncController } from "./presentation/organization-sync.controller";
import { OrganizationsController } from "./presentation/organizations.controller";

/**
 * OrganizationsModule — Bounded context: Organization administration.
 *
 * Owns the organization profile, its staff membership lifecycle, and staff
 * invitations. The Tenant and TenantMembership repositories it builds on are
 * imported from TenantsModule, which stays a thin identity-resolution module so
 * ClerkJwtGuard can depend on it without a cycle.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - Only infrastructure/ files may use PrismaService or the Clerk SDK.
 * - Use cases depend on repository/gateway interfaces via DI tokens.
 * - Controllers MUST NOT inject PrismaService or a repository implementation.
 */
@Module({
  imports: [TenantsModule, UsersModule, BillingModule],
  controllers: [OrganizationsController, OrganizationSyncController],
  providers: [
    {
      provide: ORGANIZATION_INVITATION_REPOSITORY,
      useClass: PrismaOrganizationInvitationRepository,
    },
    {
      provide: IDENTITY_PROVIDER_GATEWAY,
      useClass: ClerkIdentityProviderGateway,
    },
    GetOrganizationUseCase,
    InviteOrganizationMemberUseCase,
    ListOrganizationMembersUseCase,
    RemoveOrganizationMemberUseCase,
    SyncOrganizationUseCase,
    UpdateMemberRoleUseCase,
    UpdateOrganizationUseCase,
  ],
  exports: [ORGANIZATION_INVITATION_REPOSITORY],
})
export class OrganizationsModule {}
