/**
 * Organization — the customer workspace that owns all tenant-scoped data.
 *
 * Backed by the `Tenant` table. "Organization" is the outward-facing name used
 * across the API and UI; "Tenant" is the internal isolation key. They are the
 * same aggregate — not to be confused with TenantContact/TenantUser, which model
 * renters in the tenant portal.
 */
export interface Organization {
  id: string;
  clerkOrgId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}
