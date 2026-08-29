export interface OccupancyCounts {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
}

export interface RevenueWindow {
  start: Date;
  end: Date;
}

export interface RevenueAmounts {
  monthlyRevenue: number;
  collectedRent: number;
  outstandingAmount: number;
  outstandingCount: number;
  overdueAmount: number;
  overdueCount: number;
}

export interface MaintenanceMetrics {
  byStatus: {
    OPEN: number;
    IN_PROGRESS: number;
    RESOLVED: number;
    CLOSED: number;
  };
  byPriority: { LOW: number; MEDIUM: number; HIGH: number; URGENT: number };
  totalActive: number;
}

export interface PaymentMethodAmount {
  method: string;
  amount: number;
}

export interface OccupancyByProperty {
  propertyId: string;
  propertyName: string;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
}

export interface InvoiceReportRow {
  invoiceNumber: string;
  status: string;
  amount: number;
  dueDate: Date;
  contactName: string;
  createdAt: Date;
}

export interface MaintenanceReportRow {
  title: string;
  status: string;
  priority: string;
  unitNumber: string;
  createdAt: Date;
}
