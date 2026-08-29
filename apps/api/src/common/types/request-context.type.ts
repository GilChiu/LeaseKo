/**
 * IRequestContext
 *
 * Represents the authenticated request context extracted from the JWT payload.
 * This type is attached to `request.user` by the auth guard (Epic 2 —
 * ClerkJwtGuard will replace StubBearerGuard and populate this from the Clerk JWT).
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - `tenantId` is the single source of truth for data isolation.
 *   Every repository query MUST include a `tenant_id` filter derived from this context.
 * - `tenantId` MUST never be sourced from the HTTP request body or query params.
 * - Use `@CurrentUser()` parameter decorator (Epic 2) to inject IRequestContext
 *   into controller methods instead of accessing `req.user` directly.
 */
import { OrganizationRole } from './organization-role.type';
import { Permission } from './permission.type';

export interface IRequestContext {
  /**
   * The authenticated user's unique identifier (Clerk user ID).
   * Populated by ClerkJwtGuard from the verified JWT `sub` claim (Feature 008).
   */
  userId: string;

  /**
   * The raw Clerk organization ID from the JWT `o.id` claim.
   * Required for tenant sync operations that need to upsert a Tenant record.
   * null when no active organization session.
   */
  clerkOrgId: string | null;

  /**
   * The internal Tenant.id (UUID) resolved from clerkOrgId via TenantRepository.
   * This is the FK value used for all tenant-scoped data isolation queries.
   * null when no active org session or when the org has no Tenant row yet.
   */
  tenantId: string | null;

  /**
   * The TenantContact.id (UUID) for a tenant-portal (renter) user, resolved
   * from the active TenantUser account. null for landlord/staff users.
   */
  tenantContactId: string | null;

  /**
   * The user's coarse role, resolved by ClerkJwtGuard:
   * - 'landlord'    — org-derived staff/owner (active Clerk org → Tenant).
   * - 'tenant_user' — renter with an ACTIVE TenantUser portal account.
   * - null          — authenticated but neither org nor portal context.
   */
  role: 'landlord' | 'tenant_user' | null;

  /**
   * The landlord's fine-grained role within the organization, read from their
   * ACTIVE TenantMembership row. null for renters and for landlords who have no
   * membership yet (POST /tenants/sync provisions it).
   *
   * Enforced by @RequiresOrgRole() — never trust a role supplied by the client.
   */
  orgRole: OrganizationRole | null;

  /**
   * The permissions granted by orgRole, via ROLE_PERMISSIONS. Empty for
   * renters and for landlords with no ACTIVE membership (orgRole null).
   *
   * Enforced by @RequiresPermission() — derived server-side, never supplied
   * by the client.
   */
  permissions: readonly Permission[];
}
