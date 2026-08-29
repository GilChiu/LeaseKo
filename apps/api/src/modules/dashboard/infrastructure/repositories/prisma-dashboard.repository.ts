import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../database/prisma/prisma.service';
import { tenantFilter } from '../../../../common/utils/tenant-filter.util';
import { DashboardRepository } from '../../application/repositories/dashboard.repository';
import {
  InvoiceReportRow,
  MaintenanceMetrics,
  MaintenanceReportRow,
  OccupancyByProperty,
  OccupancyCounts,
  PaymentMethodAmount,
  RevenueAmounts,
  RevenueWindow,
} from '../../application/types/dashboard-repository.types';

@Injectable()
export class PrismaDashboardRepository implements DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getOccupancyCounts(tenantId: string): Promise<OccupancyCounts> {
    const [totalProperties, totalUnits, occupiedUnits, vacantUnits] =
      await this.prisma.$transaction([
        this.prisma.property.count({
          where: { ...tenantFilter(tenantId), deletedAt: null },
        }),
        this.prisma.unit.count({
          where: { ...tenantFilter(tenantId) },
        }),
        this.prisma.unit.count({
          where: { ...tenantFilter(tenantId), status: 'OCCUPIED' },
        }),
        this.prisma.unit.count({
          where: { ...tenantFilter(tenantId), status: 'AVAILABLE' },
        }),
      ]);

    return { totalProperties, totalUnits, occupiedUnits, vacantUnits };
  }

  async getRevenueAmounts(
    tenantId: string,
    window: RevenueWindow,
  ): Promise<RevenueAmounts> {
    const tenant = tenantFilter(tenantId);

    const [
      monthlyRevenueAgg,
      collectedRentAgg,
      outstandingAgg,
      outstandingCount,
      overdueAgg,
      overdueCount,
    ] = await this.prisma.$transaction([
      this.prisma.invoice.aggregate({
        where: {
          ...tenant,
          deletedAt: null,
          status: { in: ['PENDING', 'PAID', 'OVERDUE'] },
          dueDate: { gte: window.start, lt: window.end },
        },
        _sum: { amount: true },
      }),
      this.prisma.payment.aggregate({
        where: {
          ...tenant,
          deletedAt: null,
          status: 'COMPLETED',
          recordedAt: { gte: window.start, lt: window.end },
        },
        _sum: { amount: true },
      }),
      this.prisma.invoice.aggregate({
        where: {
          ...tenant,
          deletedAt: null,
          status: { in: ['PENDING', 'OVERDUE'] },
        },
        _sum: { amount: true },
      }),
      this.prisma.invoice.count({
        where: {
          ...tenant,
          deletedAt: null,
          status: { in: ['PENDING', 'OVERDUE'] },
        },
      }),
      this.prisma.invoice.aggregate({
        where: { ...tenant, deletedAt: null, status: 'OVERDUE' },
        _sum: { amount: true },
      }),
      this.prisma.invoice.count({
        where: { ...tenant, deletedAt: null, status: 'OVERDUE' },
      }),
    ]);

    return {
      monthlyRevenue: monthlyRevenueAgg._sum.amount?.toNumber() ?? 0,
      collectedRent: collectedRentAgg._sum.amount?.toNumber() ?? 0,
      outstandingAmount: outstandingAgg._sum.amount?.toNumber() ?? 0,
      outstandingCount,
      overdueAmount: overdueAgg._sum.amount?.toNumber() ?? 0,
      overdueCount,
    };
  }

  async getMaintenanceMetrics(tenantId: string): Promise<MaintenanceMetrics> {
    const where = { ...tenantFilter(tenantId), deletedAt: null };
    const [byStatusRows, byPriorityRows] = await Promise.all([
      this.prisma.maintenanceRequest.groupBy({
        by: ['status'],
        where,
        _count: true,
        orderBy: { status: 'asc' },
      }),
      this.prisma.maintenanceRequest.groupBy({
        by: ['priority'],
        where,
        _count: true,
        orderBy: { priority: 'asc' },
      }),
    ]);

    const byStatus = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 };
    for (const row of byStatusRows) {
      byStatus[row.status as keyof typeof byStatus] = row._count;
    }

    const byPriority = { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 };
    for (const row of byPriorityRows) {
      byPriority[row.priority as keyof typeof byPriority] = row._count;
    }

    return {
      byStatus,
      byPriority,
      totalActive: byStatus.OPEN + byStatus.IN_PROGRESS,
    };
  }

  async getPaymentsByMethod(
    tenantId: string,
    window: RevenueWindow,
  ): Promise<PaymentMethodAmount[]> {
    const rows = await this.prisma.payment.groupBy({
      by: ['method'],
      where: {
        ...tenantFilter(tenantId),
        deletedAt: null,
        status: 'COMPLETED',
        recordedAt: { gte: window.start, lt: window.end },
      },
      _sum: { amount: true },
      orderBy: { method: 'asc' },
    });

    return rows.map((r) => ({
      method: r.method,
      amount: r._sum.amount?.toNumber() ?? 0,
    }));
  }

  async getOccupiedUnitCountForWindow(
    tenantId: string,
    start: Date,
    end: Date,
  ): Promise<number> {
    const units = await this.prisma.lease.findMany({
      where: {
        ...tenantFilter(tenantId),
        deletedAt: null,
        startDate: { lt: end },
        endDate: { gte: start },
      },
      select: { unitId: true },
      distinct: ['unitId'],
    });
    return units.length;
  }

  async getOccupancyByProperty(
    tenantId: string,
  ): Promise<OccupancyByProperty[]> {
    const [properties, unitGroups] = await Promise.all([
      this.prisma.property.findMany({
        where: { ...tenantFilter(tenantId), deletedAt: null },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.unit.groupBy({
        by: ['propertyId', 'status'],
        where: { ...tenantFilter(tenantId) },
        _count: true,
        orderBy: { propertyId: 'asc' },
      }),
    ]);

    return properties.map((property) => {
      const groups = unitGroups.filter((g) => g.propertyId === property.id);
      const totalUnits = groups.reduce((sum, g) => sum + g._count, 0);
      const occupiedUnits =
        groups.find((g) => g.status === 'OCCUPIED')?._count ?? 0;
      const vacantUnits =
        groups.find((g) => g.status === 'AVAILABLE')?._count ?? 0;
      return {
        propertyId: property.id,
        propertyName: property.name,
        totalUnits,
        occupiedUnits,
        vacantUnits,
      };
    });
  }

  async listInvoicesForReport(
    tenantId: string,
    limit: number,
  ): Promise<InvoiceReportRow[]> {
    const records = await this.prisma.invoice.findMany({
      where: { ...tenantFilter(tenantId), deletedAt: null },
      include: { tenantContact: true },
      orderBy: { dueDate: 'desc' },
      take: limit,
    });

    return records.map((r) => ({
      invoiceNumber: r.invoiceNumber,
      status: r.status,
      amount: r.amount.toNumber(),
      dueDate: r.dueDate,
      contactName: `${r.tenantContact.firstName} ${r.tenantContact.lastName}`,
      createdAt: r.createdAt,
    }));
  }

  async listMaintenanceForReport(
    tenantId: string,
    limit: number,
  ): Promise<MaintenanceReportRow[]> {
    const records = await this.prisma.maintenanceRequest.findMany({
      where: { ...tenantFilter(tenantId), deletedAt: null },
      include: { unit: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return records.map((r) => ({
      title: r.title,
      status: r.status,
      priority: r.priority,
      unitNumber: r.unit.unitNumber,
      createdAt: r.createdAt,
    }));
  }
}
