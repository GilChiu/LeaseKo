import { Inject, Injectable } from '@nestjs/common';
import {
  DASHBOARD_REPOSITORY,
  DashboardRepository,
} from '../repositories/dashboard.repository';
import {
  ExecutiveDashboard,
  RevenueTrendPoint,
} from '../../domain/entities/executive-dashboard.entity';
import { lastNMonths, monthWindow } from '../month-window.util';

export interface GetExecutiveDashboardUseCaseInput {
  tenantId: string;
  months?: number;
}

const DEFAULT_MONTHS = 6;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * GetExecutiveDashboardUseCase (US 27.1) — the owner executive view: current
 * occupancy + current-month revenue, an N-month billed/collected/occupancy
 * trend, maintenance metrics, and current-month payments by method.
 */
@Injectable()
export class GetExecutiveDashboardUseCase {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboard: DashboardRepository,
  ) {}

  async execute(
    input: GetExecutiveDashboardUseCaseInput,
  ): Promise<ExecutiveDashboard> {
    const { tenantId } = input;
    const months = input.months ?? DEFAULT_MONTHS;

    const now = new Date();
    const currentWindow = monthWindow(
      now.getUTCFullYear(),
      now.getUTCMonth() + 1,
    );

    const [counts, currentRevenue, maintenance, paymentsByMethod] =
      await Promise.all([
        this.dashboard.getOccupancyCounts(tenantId),
        this.dashboard.getRevenueAmounts(tenantId, currentWindow),
        this.dashboard.getMaintenanceMetrics(tenantId),
        this.dashboard.getPaymentsByMethod(tenantId, currentWindow),
      ]);

    const occupancyPercentage =
      counts.totalUnits > 0
        ? round2((counts.occupiedUnits / counts.totalUnits) * 100)
        : 0;

    // Build the N-month trend. Occupancy% uses the current total-units as the
    // denominator (units aren't snapshotted historically).
    const trends: RevenueTrendPoint[] = [];
    for (const { year, month } of lastNMonths(months)) {
      const window = monthWindow(year, month);
      const [amounts, occupied] = await Promise.all([
        this.dashboard.getRevenueAmounts(tenantId, window),
        this.dashboard.getOccupiedUnitCountForWindow(
          tenantId,
          window.start,
          window.end,
        ),
      ]);
      trends.push({
        year,
        month,
        billed: amounts.monthlyRevenue,
        collected: amounts.collectedRent,
        occupancyPercentage:
          counts.totalUnits > 0
            ? round2((occupied / counts.totalUnits) * 100)
            : 0,
      });
    }

    return {
      occupancy: {
        totalProperties: counts.totalProperties,
        totalUnits: counts.totalUnits,
        occupiedUnits: counts.occupiedUnits,
        vacantUnits: counts.vacantUnits,
        occupancyPercentage,
      },
      revenue: {
        year: now.getUTCFullYear(),
        month: now.getUTCMonth() + 1,
        monthlyRevenue: currentRevenue.monthlyRevenue,
        collectedRent: currentRevenue.collectedRent,
        outstandingAmount: currentRevenue.outstandingAmount,
        outstandingCount: currentRevenue.outstandingCount,
        overdueAmount: currentRevenue.overdueAmount,
        overdueCount: currentRevenue.overdueCount,
      },
      trends,
      maintenance,
      paymentsByMethod,
    };
  }
}
