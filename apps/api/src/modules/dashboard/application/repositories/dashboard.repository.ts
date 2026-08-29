import {
  InvoiceReportRow,
  MaintenanceMetrics,
  MaintenanceReportRow,
  OccupancyByProperty,
  OccupancyCounts,
  PaymentMethodAmount,
  RevenueAmounts,
  RevenueWindow,
} from '../types/dashboard-repository.types';

export const DASHBOARD_REPOSITORY = Symbol('DASHBOARD_REPOSITORY');

export interface DashboardRepository {
  getOccupancyCounts(tenantId: string): Promise<OccupancyCounts>;

  getRevenueAmounts(
    tenantId: string,
    window: RevenueWindow,
  ): Promise<RevenueAmounts>;

  /** Maintenance request counts grouped by status and priority (all-time). */
  getMaintenanceMetrics(tenantId: string): Promise<MaintenanceMetrics>;

  /** COMPLETED payment totals grouped by method within a window. */
  getPaymentsByMethod(
    tenantId: string,
    window: RevenueWindow,
  ): Promise<PaymentMethodAmount[]>;

  /**
   * Count distinct units that had a lease overlapping [start, end).
   * Historical-occupancy proxy derived from lease dates (occupancy is not
   * snapshotted); does not model early termination.
   */
  getOccupiedUnitCountForWindow(
    tenantId: string,
    start: Date,
    end: Date,
  ): Promise<number>;

  /** Per-property unit occupancy breakdown (current snapshot). */
  getOccupancyByProperty(tenantId: string): Promise<OccupancyByProperty[]>;

  /** Flat invoice rows for the invoice report (capped). */
  listInvoicesForReport(
    tenantId: string,
    limit: number,
  ): Promise<InvoiceReportRow[]>;

  /** Flat maintenance rows for the maintenance report (capped). */
  listMaintenanceForReport(
    tenantId: string,
    limit: number,
  ): Promise<MaintenanceReportRow[]>;
}
