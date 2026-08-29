import { Lease } from '../../domain/entities/lease.entity';
import {
  CreateLeaseInput,
  FindPagedByTenantOptions,
  PagedLeases,
} from '../types/lease-repository.types';

/**
 * LeaseRepository — application-layer interface for Lease data access.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT import from @prisma/client or PrismaService.
 * - Use cases MUST inject this interface via LEASE_REPOSITORY token.
 * - Controllers MUST NOT inject PrismaLeaseRepository directly.
 *
 * Tenant-safety rules:
 * - Every method requires tenantId for workspace isolation.
 * - tenantId is supplied from verified request context — NEVER from body/query/header.
 */
export const LEASE_REPOSITORY = Symbol('LEASE_REPOSITORY');

export interface LeaseRepository {
  /**
   * Create a new Lease after verifying that unitId, propertyId, and tenantContactId
   * all belong to the given tenant (non-archived).
   * Returns null if any referenced entity is not found or belongs to a different tenant.
   */
  create(input: CreateLeaseInput): Promise<Lease | null>;

  /**
   * Return a paginated slice of non-deleted leases for a tenant, ordered by createdAt DESC.
   * Optionally filters by status. tenantId MUST come from verified request context.
   */
  findPagedByTenant(
    tenantId: string,
    options: FindPagedByTenantOptions,
  ): Promise<PagedLeases>;

  /**
   * Find a single non-deleted lease by ID within a workspace.
   * Returns null when: ID does not exist, belongs to a different tenant, or is soft-deleted.
   * All three cases are intentionally indistinguishable to prevent information leakage.
   */
  findById(id: string, tenantId: string): Promise<Lease | null>;

  /**
   * Atomically transition DRAFT → ACTIVE and mark the unit OCCUPIED.
   * Returns null if the lease is not found or belongs to a different tenant.
   * Status validation (must be DRAFT) is the caller's responsibility.
   */
  activate(id: string, tenantId: string): Promise<Lease | null>;

  /**
   * Atomically transition ACTIVE → EXPIRED and mark the unit AVAILABLE.
   * Returns null if the lease is not found or belongs to a different tenant.
   * Status validation (must be ACTIVE) is the caller's responsibility.
   */
  expire(id: string, tenantId: string): Promise<Lease | null>;

  /**
   * Atomically transition ACTIVE → TERMINATED and mark the unit AVAILABLE.
   * Returns null if the lease is not found or belongs to a different tenant.
   * Status validation (must be ACTIVE) is the caller's responsibility.
   */
  terminate(id: string, tenantId: string): Promise<Lease | null>;

  /**
   * Check whether a unit already has a non-deleted ACTIVE lease within the tenant.
   * Used to enforce the one-active-lease-per-unit invariant before activation.
   */
  hasActiveLeaseForUnit(unitId: string, tenantId: string): Promise<boolean>;

  /**
   * Return all non-deleted ACTIVE leases for a tenant.
   * Used by recurring invoice generation to determine which leases need billing.
   */
  findActiveByTenant(tenantId: string): Promise<Lease[]>;

  /**
   * Return the current ACTIVE lease for a specific tenant contact (renter), or null.
   * Used by the tenant portal so a renter can view their own lease. When multiple
   * ACTIVE leases somehow exist, the most recently created one is returned.
   * tenantId MUST come from verified request context for workspace isolation.
   */
  findActiveByTenantContact(
    tenantId: string,
    tenantContactId: string,
  ): Promise<Lease | null>;

  /**
   * Return the current ACTIVE lease for a unit within a tenant, or null.
   * Used to resolve the renter to notify for a maintenance request (which links
   * only to a unit). tenantId MUST come from verified request context.
   */
  findActiveByUnit(tenantId: string, unitId: string): Promise<Lease | null>;

  /**
   * SYSTEM-SCHEDULER query (cross-tenant, no tenantFilter): return all
   * non-deleted ACTIVE leases whose endDate is on or before `before`.
   * Used by the lease-expiration reminder scheduler; each row carries its own
   * tenantId / tenantContactId. MUST NOT be exposed to request-scoped paths.
   */
  findActiveExpiringBefore(before: Date): Promise<Lease[]>;
}
