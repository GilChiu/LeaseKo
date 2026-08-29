import { OccupancyMetrics } from './occupancy-metrics.entity';
import { RevenueMetrics } from './revenue-metrics.entity';
import {
  MaintenanceMetrics,
  PaymentMethodAmount,
} from '../../application/types/dashboard-repository.types';

export interface RevenueTrendPoint {
  year: number;
  month: number;
  billed: number;
  collected: number;
  occupancyPercentage: number;
}

export interface ExecutiveDashboard {
  occupancy: OccupancyMetrics;
  revenue: RevenueMetrics;
  trends: RevenueTrendPoint[];
  maintenance: MaintenanceMetrics;
  paymentsByMethod: PaymentMethodAmount[];
}
