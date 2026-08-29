import { SetMetadata } from "@nestjs/common";
import { OrganizationRole } from "../types/organization-role.type";

export const REQUIRED_ORG_ROLES_KEY = "requiredOrgRoles";

/**
 * Restricts a landlord route to holders of one of the listed organization roles.
 *
 * Implies @RequiresTenant() — ClerkJwtGuard resolves the caller's ACTIVE
 * TenantMembership for the current tenant and rejects with 403 when the role is
 * absent or not listed. The role is never read from the request body or headers.
 */
export const RequiresOrgRole = (
  ...roles: OrganizationRole[]
): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRED_ORG_ROLES_KEY, roles);
