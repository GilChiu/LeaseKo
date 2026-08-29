import { ApiProperty } from '@nestjs/swagger';
import { ExecutiveDashboard } from '../../domain/entities/executive-dashboard.entity';
import { OccupancyMetricsResponseDto } from './occupancy-metrics-response.dto';
import { RevenueMetricsResponseDto } from './revenue-metrics-response.dto';

class RevenueTrendPointDto {
  @ApiProperty({ example: 2026 })
  year!: number;

  @ApiProperty({ example: 6 })
  month!: number;

  @ApiProperty({ example: 125000, description: 'Billed in the month' })
  billed!: number;

  @ApiProperty({ example: 98000, description: 'Collected in the month' })
  collected!: number;

  @ApiProperty({ example: 80 })
  occupancyPercentage!: number;
}

class MaintenanceMetricsDto {
  @ApiProperty({
    example: { OPEN: 3, IN_PROGRESS: 2, RESOLVED: 10, CLOSED: 5 },
  })
  byStatus!: Record<string, number>;

  @ApiProperty({ example: { LOW: 4, MEDIUM: 8, HIGH: 6, URGENT: 2 } })
  byPriority!: Record<string, number>;

  @ApiProperty({ example: 5 })
  totalActive!: number;
}

class PaymentMethodAmountDto {
  @ApiProperty({ example: 'GCASH' })
  method!: string;

  @ApiProperty({ example: 42000 })
  amount!: number;
}

export class ExecutiveDashboardResponseDto {
  @ApiProperty({ type: OccupancyMetricsResponseDto })
  occupancy!: OccupancyMetricsResponseDto;

  @ApiProperty({ type: RevenueMetricsResponseDto })
  revenue!: RevenueMetricsResponseDto;

  @ApiProperty({ type: [RevenueTrendPointDto] })
  trends!: RevenueTrendPointDto[];

  @ApiProperty({ type: MaintenanceMetricsDto })
  maintenance!: MaintenanceMetricsDto;

  @ApiProperty({ type: [PaymentMethodAmountDto] })
  paymentsByMethod!: PaymentMethodAmountDto[];

  static fromDomain(
    dashboard: ExecutiveDashboard,
  ): ExecutiveDashboardResponseDto {
    const dto = new ExecutiveDashboardResponseDto();
    dto.occupancy = OccupancyMetricsResponseDto.fromDomain(dashboard.occupancy);
    dto.revenue = RevenueMetricsResponseDto.fromDomain(dashboard.revenue);
    dto.trends = dashboard.trends.map((t) => ({ ...t }));
    dto.maintenance = {
      byStatus: dashboard.maintenance.byStatus,
      byPriority: dashboard.maintenance.byPriority,
      totalActive: dashboard.maintenance.totalActive,
    };
    dto.paymentsByMethod = dashboard.paymentsByMethod.map((p) => ({ ...p }));
    return dto;
  }
}
