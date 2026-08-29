/**
 * Permission — a fine-grained capability within an organization, layered on
 * top of OrganizationRole.
 *
 * Permissions are never persisted or client-supplied: ROLE_PERMISSIONS derives
 * them entirely from the caller's stored OrganizationRole, so a role change
 * takes effect on the member's very next request (same guarantee as orgRole
 * itself). Enforced by @RequiresPermission() inside ClerkJwtGuard.
 */
import { OrganizationRole } from "./organization-role.type";

export type Permission =
  | "organization:update"
  | "organization:members:invite"
  | "organization:members:remove"
  | "organization:members:role:update";

export const PERMISSIONS: readonly Permission[] = [
  "organization:update",
  "organization:members:invite",
  "organization:members:remove",
  "organization:members:role:update",
] as const;

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

/**
 * Static role→permission map. OWNER and ADMIN currently hold every permission
 * (mirroring ORGANIZATION_ADMIN_ROLES); PROPERTY_MANAGER and STAFF hold none.
 */
export const ROLE_PERMISSIONS: Record<OrganizationRole, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  ADMIN: PERMISSIONS,
  PROPERTY_MANAGER: [],
  STAFF: [],
};
