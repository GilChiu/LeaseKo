import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  DASHBOARD_REPOSITORY,
  DashboardRepository,
} from '../../dashboard/application/repositories/dashboard.repository';
import {
  lastNMonths,
  monthWindow,
} from '../../dashboard/application/month-window.util';
import { ReportKind, ReportTable } from './report.model';

export const MAX_REPORT_ROWS = 5000;

/**
 * ReportDataService — builds a format-agnostic ReportTable for each report kind
 * from the dashboard analytics repository. Serialization (CSV/PDF) happens
 * separately.
 */
@Injectable()
export class ReportDataService {
  private readonly logger = new Logger(ReportDataService.name);

  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboard: DashboardRepository,
  ) {}

  async build(
    kind: ReportKind,
    tenantId: string,
    opts: { months?: number } = {},
  ): Promise<ReportTable> {
    switch (kind) {
      case 'revenue':
        return this.revenue(tenantId, opts.months ?? 6);
      case 'occupancy':
        return this.occupancy(tenantId);
      case 'maintenance':
        return this.maintenance(tenantId);
      case 'invoices':
        return this.invoices(tenantId);
    }
  }

  private async revenue(
    tenantId: string,
    months: number,
  ): Promise<ReportTable> {
    const rows: (string | number)[][] = [];
    for (const { year, month } of lastNMonths(months)) {
      const amounts = await this.dashboard.getRevenueAmounts(
        tenantId,
        monthWindow(year, month),
      );
      rows.push([
        `${year}-${String(month).padStart(2, '0')}`,
        amounts.monthlyRevenue,
        amounts.collectedRent,
      ]);
    }
    return {
      title: 'Monthly Revenue Report',
      columns: ['Month', 'Billed', 'Collected'],
      rows,
      generatedAt: new Date(),
    };
  }

  private async occupancy(tenantId: string): Promise<ReportTable> {
    const properties = await this.dashboard.getOccupancyByProperty(tenantId);
    return {
      title: 'Occupancy Report',
      columns: ['Property', 'Units', 'Occupied', 'Vacant', 'Occupancy %'],
      rows: properties.map((p) => [
        p.propertyName,
        p.totalUnits,
        p.occupiedUnits,
        p.vacantUnits,
        p.totalUnits > 0
          ? Math.round((p.occupiedUnits / p.totalUnits) * 10000) / 100
          : 0,
      ]),
      generatedAt: new Date(),
    };
  }

  private async maintenance(tenantId: string): Promise<ReportTable> {
    const records = await this.dashboard.listMaintenanceForReport(
      tenantId,
      MAX_REPORT_ROWS,
    );
    this.warnIfTruncated('maintenance', records.length);
    return {
      title: 'Maintenance Report',
      columns: ['Title', 'Status', 'Priority', 'Unit', 'Created'],
      rows: records.map((r) => [
        r.title,
        r.status,
        r.priority,
        r.unitNumber,
        r.createdAt.toISOString().slice(0, 10),
      ]),
      generatedAt: new Date(),
    };
  }

  private async invoices(tenantId: string): Promise<ReportTable> {
    const records = await this.dashboard.listInvoicesForReport(
      tenantId,
      MAX_REPORT_ROWS,
    );
    this.warnIfTruncated('invoices', records.length);
    return {
      title: 'Invoice Report',
      columns: ['Invoice #', 'Status', 'Amount', 'Due Date', 'Tenant'],
      rows: records.map((r) => [
        r.invoiceNumber,
        r.status,
        r.amount,
        r.dueDate.toISOString().slice(0, 10),
        r.contactName,
      ]),
      generatedAt: new Date(),
    };
  }

  private warnIfTruncated(kind: string, count: number): void {
    if (count >= MAX_REPORT_ROWS) {
      this.logger.warn(
        `${kind} report hit the ${MAX_REPORT_ROWS}-row cap; output may be truncated.`,
      );
    }
  }
}
