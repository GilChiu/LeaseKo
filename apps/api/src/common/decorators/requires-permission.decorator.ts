import { SetMetadata } from "@nestjs/common";
import { Permission } from "../types/permission.type";

export const REQUIRED_PERMISSIONS_KEY = "requiredPermissions";

/**
 * Restricts a landlord route to callers whose organization role grants every
 * listed permission.
 *
 * Implies @RequiresTenant() — ClerkJwtGuard derives the caller's permissions
 * from their ACTIVE TenantMembership role (via ROLE_PERMISSIONS) and rejects
 * with 403 when any listed permission is missing. Permissions are never read
 * from the request body or headers.
 */
export const RequiresPermission = (
  ...permissions: Permission[]
): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
