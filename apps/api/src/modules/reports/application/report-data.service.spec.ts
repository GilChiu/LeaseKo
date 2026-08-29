import { ReportDataService } from './report-data.service';
import { DashboardRepository } from '../../dashboard/application/repositories/dashboard.repository';

describe('ReportDataService', () => {
  const dashboard: DashboardRepository = {
    getOccupancyCounts: jest.fn(),
    getRevenueAmounts: jest.fn(),
    getMaintenanceMetrics: jest.fn(),
    getPaymentsByMethod: jest.fn(),
    getOccupiedUnitCountForWindow: jest.fn(),
    getOccupancyByProperty: jest.fn(),
    listInvoicesForReport: jest.fn(),
    listMaintenanceForReport: jest.fn(),
  };

  let service: ReportDataService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ReportDataService(dashboard);
  });

  it('builds a revenue table with a row per month', async () => {
    (dashboard.getRevenueAmounts as jest.Mock).mockResolvedValue({
      monthlyRevenue: 100,
      collectedRent: 80,
      outstandingAmount: 0,
      outstandingCount: 0,
      overdueAmount: 0,
      overdueCount: 0,
    });

    const table = await service.build('revenue', 'tenant_A', { months: 3 });

    expect(table.title).toBe('Monthly Revenue Report');
    expect(table.columns).toEqual(['Month', 'Billed', 'Collected']);
    expect(table.rows).toHaveLength(3);
    expect(table.rows[0][1]).toBe(100);
  });

  it('builds an occupancy table from per-property data', async () => {
    (dashboard.getOccupancyByProperty as jest.Mock).mockResolvedValue([
      { propertyId: 'p1', propertyName: 'Alpha', totalUnits: 4, occupiedUnits: 3, vacantUnits: 1 },
    ]);

    const table = await service.build('occupancy', 'tenant_A');

    expect(table.columns).toContain('Occupancy %');
    expect(table.rows[0]).toEqual(['Alpha', 4, 3, 1, 75]);
  });

  it('builds an invoice table from listing data', async () => {
    (dashboard.listInvoicesForReport as jest.Mock).mockResolvedValue([
      {
        invoiceNumber: 'INV-1',
        status: 'PENDING',
        amount: 2500,
        dueDate: new Date('2026-07-01'),
        contactName: 'Rey Renter',
        createdAt: new Date('2026-06-01'),
      },
    ]);

    const table = await service.build('invoices', 'tenant_A');

    expect(table.rows[0]).toEqual([
      'INV-1',
      'PENDING',
      2500,
      '2026-07-01',
      'Rey Renter',
    ]);
  });

  it('builds a maintenance table from listing data', async () => {
    (dashboard.listMaintenanceForReport as jest.Mock).mockResolvedValue([
      {
        title: 'Leak',
        status: 'OPEN',
        priority: 'HIGH',
        unitNumber: '2B',
        createdAt: new Date('2026-06-10'),
      },
    ]);

    const table = await service.build('maintenance', 'tenant_A');

    expect(table.rows[0]).toEqual(['Leak', 'OPEN', 'HIGH', '2B', '2026-06-10']);
  });
});
