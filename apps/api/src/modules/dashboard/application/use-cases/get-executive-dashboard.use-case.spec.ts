import { GetExecutiveDashboardUseCase } from './get-executive-dashboard.use-case';
import {
  DASHBOARD_REPOSITORY,
  DashboardRepository,
} from '../repositories/dashboard.repository';

void DASHBOARD_REPOSITORY;

const amounts = {
  monthlyRevenue: 125000,
  collectedRent: 98000,
  outstandingAmount: 54000,
  outstandingCount: 12,
  overdueAmount: 21000,
  overdueCount: 4,
};

const maintenance = {
  byStatus: { OPEN: 3, IN_PROGRESS: 2, RESOLVED: 10, CLOSED: 5 },
  byPriority: { LOW: 4, MEDIUM: 8, HIGH: 6, URGENT: 2 },
  totalActive: 5,
};

describe('GetExecutiveDashboardUseCase', () => {
  const mockRepo: DashboardRepository = {
    getOccupancyCounts: jest.fn(),
    getRevenueAmounts: jest.fn(),
    getMaintenanceMetrics: jest.fn(),
    getPaymentsByMethod: jest.fn(),
    getOccupiedUnitCountForWindow: jest.fn(),
    getOccupancyByProperty: jest.fn(),
    listInvoicesForReport: jest.fn(),
    listMaintenanceForReport: jest.fn(),
  };

  let useCase: GetExecutiveDashboardUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new GetExecutiveDashboardUseCase(mockRepo);
    (mockRepo.getOccupancyCounts as jest.Mock).mockResolvedValue({
      totalProperties: 5,
      totalUnits: 40,
      occupiedUnits: 32,
      vacantUnits: 6,
    });
    (mockRepo.getRevenueAmounts as jest.Mock).mockResolvedValue(amounts);
    (mockRepo.getMaintenanceMetrics as jest.Mock).mockResolvedValue(maintenance);
    (mockRepo.getPaymentsByMethod as jest.Mock).mockResolvedValue([
      { method: 'GCASH', amount: 42000 },
    ]);
    (mockRepo.getOccupiedUnitCountForWindow as jest.Mock).mockResolvedValue(32);
  });

  it('composes occupancy, current revenue, maintenance, and payments', async () => {
    const result = await useCase.execute({ tenantId: 'tenant_A', months: 6 });

    expect(result.occupancy.occupancyPercentage).toBe(80);
    expect(result.revenue.monthlyRevenue).toBe(125000);
    expect(result.maintenance).toEqual(maintenance);
    expect(result.paymentsByMethod).toEqual([{ method: 'GCASH', amount: 42000 }]);
  });

  it('builds a trend of the requested length with computed occupancy %', async () => {
    const result = await useCase.execute({ tenantId: 'tenant_A', months: 3 });

    expect(result.trends).toHaveLength(3);
    // occupied 32 / total 40 = 80%
    expect(result.trends[0].occupancyPercentage).toBe(80);
    expect(result.trends[0].billed).toBe(125000);
    expect(result.trends[0].collected).toBe(98000);
  });

  it('defaults to 6 months when not specified', async () => {
    const result = await useCase.execute({ tenantId: 'tenant_A' });
    expect(result.trends).toHaveLength(6);
  });

  it('forwards the caller tenant to the repository', async () => {
    await useCase.execute({ tenantId: 'tenant_B', months: 1 });
    expect(mockRepo.getOccupancyCounts).toHaveBeenCalledWith('tenant_B');
    expect(mockRepo.getMaintenanceMetrics).toHaveBeenCalledWith('tenant_B');
  });

  it('reports 0% occupancy when there are no units', async () => {
    (mockRepo.getOccupancyCounts as jest.Mock).mockResolvedValue({
      totalProperties: 0,
      totalUnits: 0,
      occupiedUnits: 0,
      vacantUnits: 0,
    });

    const result = await useCase.execute({ tenantId: 'tenant_A', months: 2 });

    expect(result.occupancy.occupancyPercentage).toBe(0);
    expect(result.trends[0].occupancyPercentage).toBe(0);
  });
});
