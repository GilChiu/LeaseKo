/**
 * OrganizationRole — the role a staff member holds within an organization (Tenant).
 *
 * Mirrors the Prisma `OrganizationRole` enum as a string union so that the domain,
 * application, and common layers never import from @prisma/client (constitution
 * rule: Prisma is infrastructure-only). Infrastructure repositories map between
 * this union and the generated Prisma enum — the values are identical.
 *
 * Distinct from IRequestContext.role, which only separates landlord from renter.
 */
export type OrganizationRole = "OWNER" | "ADMIN" | "PROPERTY_MANAGER" | "STAFF";

export const ORGANIZATION_ROLES: readonly OrganizationRole[] = [
  "OWNER",
  "ADMIN",
  "PROPERTY_MANAGER",
  "STAFF",
] as const;

/** Roles permitted to administer the organization itself (profile, members, invitations). */
export const ORGANIZATION_ADMIN_ROLES: readonly OrganizationRole[] = [
  "OWNER",
  "ADMIN",
] as const;

export function isOrganizationRole(value: string): value is OrganizationRole {
  return (ORGANIZATION_ROLES as readonly string[]).includes(value);
}

/**
 * Seniority ordering, used to stop a member from acting on someone who outranks
 * them (e.g. an ADMIN removing an OWNER). Higher number wins.
 */
export const ORGANIZATION_ROLE_RANK: Record<OrganizationRole, number> = {
  OWNER: 3,
  ADMIN: 2,
  PROPERTY_MANAGER: 1,
  STAFF: 0,
};

/** True when `actor` may administer a member (or grant a role) at `target`'s level. */
export function outranksOrEquals(
  actor: OrganizationRole,
  target: OrganizationRole,
): boolean {
  return ORGANIZATION_ROLE_RANK[actor] >= ORGANIZATION_ROLE_RANK[target];
}
