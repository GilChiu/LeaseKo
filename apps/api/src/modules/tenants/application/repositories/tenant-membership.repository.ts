import { OrganizationRole } from "../../../../common/types/organization-role.type";

/**
 * TenantMembershipRepository — application-layer interface for TenantMembership data access.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - This interface MUST NOT import from @prisma/client or PrismaService.
 * - Use cases MUST inject this interface via TENANT_MEMBERSHIP_REPOSITORY token.
 *
 * NOTE: TenantMembership is a global identity model. The userId and tenantId
 * parameters in these methods are composite lookup keys — not tenant isolation
 * filters in the ITenantScopedRepository sense. Future tenant-owned business
 * models (Property, Unit, etc.) will use tenantFilter() for isolation.
 *
 * Even so, every method that addresses a membership by its own id also takes a
 * tenantId and filters on it, so a membership belonging to another organization
 * is indistinguishable from one that does not exist.
 *
 * @see apps/api/src/modules/tenants/infrastructure/repositories/prisma-tenant-membership.repository.ts
 * @see apps/api/src/common/repositories/tenant-scoped.repository.interface.ts
 * @see docs/data-layer.md
 */
export const TENANT_MEMBERSHIP_REPOSITORY = Symbol("TENANT_MEMBERSHIP_REPOSITORY");

// ─────────────────────────────────────────────────────────────────────────────
// Output types
// ─────────────────────────────────────────────────────────────────────────────

export type MembershipStatus = "ACTIVE" | "REMOVED";

export interface TenantMembershipRecord {
  id: string;
  userId: string;
  tenantId: string;
  role: OrganizationRole;
  status: MembershipStatus;
  createdAt: Date;
  updatedAt: Date;
}

/** A membership joined with the identity fields needed to render a member list. */
export interface TenantMembershipWithUser extends TenantMembershipRecord {
  user: {
    id: string;
    clerkUserId: string;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Input types
// ─────────────────────────────────────────────────────────────────────────────

export interface CreateTenantMembershipInput {
  userId: string;
  tenantId: string;
  /** Defaults to "STAFF" if not provided. */
  role?: OrganizationRole;
}

// ─────────────────────────────────────────────────────────────────────────────
// Repository interface
// ─────────────────────────────────────────────────────────────────────────────

export interface TenantMembershipRepository {
  /**
   * Find the membership record for a specific user-tenant pair, regardless of status.
   * Returns null if no membership exists.
   * Uses the composite unique index [userId, tenantId].
   */
  findMembership(
    userId: string,
    tenantId: string,
  ): Promise<TenantMembershipRecord | null>;

  /**
   * Resolve the organization role a Clerk identity holds in a tenant, joining
   * through User so the guard needs only the Clerk user ID from the JWT.
   *
   * Returns null when there is no membership or it has been REMOVED, so a
   * removed member immediately loses their organization role.
   */
  findActiveRoleByClerkUserId(
    clerkUserId: string,
    tenantId: string,
  ): Promise<OrganizationRole | null>;

  /**
   * Find a membership by its own id, scoped to the given tenant.
   * Returns null when the membership does not exist OR belongs to another tenant.
   */
  findByIdForTenant(
    id: string,
    tenantId: string,
  ): Promise<TenantMembershipRecord | null>;

  /**
   * Create a new user-tenant membership.
   * Throws if the [userId, tenantId] pair already exists (P2002).
   * Defaults role to "STAFF" if not provided.
   */
  create(input: CreateTenantMembershipInput): Promise<TenantMembershipRecord>;

  /**
   * Reinstate a REMOVED membership as ACTIVE with the given role.
   * Returns null if no membership with the given id exists in this tenant.
   */
  reactivate(
    id: string,
    tenantId: string,
    role: OrganizationRole,
  ): Promise<TenantMembershipRecord | null>;

  /**
   * Mark a membership REMOVED, revoking the member's access to the organization.
   * Returns null when the membership does not exist OR belongs to another tenant.
   */
  markRemoved(
    id: string,
    tenantId: string,
  ): Promise<TenantMembershipRecord | null>;

  /**
   * Update a membership's role, returning it joined with identity fields for
   * the response. Returns null when the membership does not exist OR belongs
   * to another tenant.
   */
  updateRole(
    id: string,
    tenantId: string,
    role: OrganizationRole,
  ): Promise<TenantMembershipWithUser | null>;

  /**
   * Return all tenant memberships for a given user (across all tenants).
   * Returns empty array if the user has no memberships.
   */
  findUserTenants(userId: string): Promise<TenantMembershipRecord[]>;

  /**
   * Return all user memberships for a given tenant, regardless of status.
   * Returns empty array if the tenant has no members.
   */
  findTenantUsers(tenantId: string): Promise<TenantMembershipRecord[]>;

  /**
   * Return the tenant's ACTIVE members joined with their identity fields,
   * ordered oldest membership first.
   */
  findActiveMembersWithUser(
    tenantId: string,
  ): Promise<TenantMembershipWithUser[]>;

  /**
   * Count the tenant's ACTIVE members holding the given role.
   * Used to stop the last OWNER from being removed.
   */
  countActiveByRole(tenantId: string, role: OrganizationRole): Promise<number>;

  /**
   * Count all of the tenant's ACTIVE members, regardless of role.
   * Used for subscription plan-limit checks before adding a member.
   */
  countActive(tenantId: string): Promise<number>;
}
