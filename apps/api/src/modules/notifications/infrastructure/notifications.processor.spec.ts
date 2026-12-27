import {
  JobHandlerRegistry,
  JobMessage,
} from '../../../common/jobs/job-handler.registry';
import { NotificationsProcessor } from './notifications.processor';
import { InvoiceRepository } from '../../invoices/application/repositories/invoice.repository';
import { LeaseRepository } from '../../leases/application/repositories/lease.repository';
import { MaintenanceRequestRepository } from '../../maintenance/application/repositories/maintenance-request.repository';
import { TenantContactRepository } from '../../contacts/application/repositories/tenant-contact.repository';
import { NotificationRepository } from '../application/repositories/notification.repository';
import { NotificationService } from '../application/notification.service';
import { NOTIFICATION_JOBS } from '../../../common/jobs/job-names';

const contact = {
  id: 'contact_001',
  tenantId: 'tenant_A',
  firstName: 'Rey',
  lastName: 'Renter',
  email: 'renter@example.com',
  phone: null,
  idNumber: null,
  notes: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function makeJob(name: string, data: unknown): JobMessage {
  return { name, data };
}

describe('NotificationsProcessor', () => {
  const invoices = { findById: jest.fn() } as unknown as InvoiceRepository;
  const leases = {
    findById: jest.fn(),
    findActiveByUnit: jest.fn(),
  } as unknown as LeaseRepository;
  const maintenance = {
    findById: jest.fn(),
  } as unknown as MaintenanceRequestRepository;
  const contacts = { findById: jest.fn() } as unknown as TenantContactRepository;
  const notifications = {
    existsRecent: jest.fn(),
  } as unknown as NotificationRepository;
  const notificationService = {
    send: jest.fn(),
  } as unknown as NotificationService;

  let processor: NotificationsProcessor;

  beforeEach(() => {
    jest.clearAllMocks();
    (notifications.existsRecent as jest.Mock).mockResolvedValue(false);
    (contacts.findById as jest.Mock).mockResolvedValue(contact);
    processor = new NotificationsProcessor(
      invoices,
      leases,
      maintenance,
      contacts,
      notifications,
      notificationService,
      new JobHandlerRegistry(),
    );
  });

  it('invoice-reminder: resolves invoice + contact and sends', async () => {
    (invoices.findById as jest.Mock).mockResolvedValue({
      id: 'inv_1',
      invoiceNumber: 'INV-1',
      amount: 1000,
      dueDate: new Date('2026-07-01'),
    });

    await processor.process(
      makeJob(NOTIFICATION_JOBS.invoiceReminder, {
        tenantId: 'tenant_A',
        invoiceId: 'inv_1',
        tenantContactId: 'contact_001',
      }),
    );

    expect(notificationService.send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'INVOICE_REMINDER',
        recipientEmail: 'renter@example.com',
        relatedId: 'inv_1',
      }),
    );
  });

  it('invoice-reminder: skips when a notification already exists today (dedupe)', async () => {
    (notifications.existsRecent as jest.Mock).mockResolvedValue(true);

    await processor.process(
      makeJob(NOTIFICATION_JOBS.invoiceReminder, {
        tenantId: 'tenant_A',
        invoiceId: 'inv_1',
        tenantContactId: 'contact_001',
      }),
    );

    expect(notificationService.send).not.toHaveBeenCalled();
  });

  it('maintenance-update: resolves unit → active lease → contact and sends', async () => {
    (maintenance.findById as jest.Mock).mockResolvedValue({
      id: 'mr_1',
      title: 'Leaky faucet',
      status: 'IN_PROGRESS',
    });
    (leases.findActiveByUnit as jest.Mock).mockResolvedValue({
      tenantContactId: 'contact_001',
    });

    await processor.process(
      makeJob(NOTIFICATION_JOBS.maintenanceUpdate, {
        tenantId: 'tenant_A',
        maintenanceRequestId: 'mr_1',
        unitId: 'unit_001',
        status: 'IN_PROGRESS',
      }),
    );

    expect(notificationService.send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'MAINTENANCE_UPDATE',
        recipientEmail: 'renter@example.com',
        relatedId: 'mr_1',
      }),
    );
  });

  it('maintenance-update: skips when the unit has no active lease', async () => {
    (maintenance.findById as jest.Mock).mockResolvedValue({
      id: 'mr_1',
      title: 'Leaky faucet',
      status: 'IN_PROGRESS',
    });
    (leases.findActiveByUnit as jest.Mock).mockResolvedValue(null);

    await processor.process(
      makeJob(NOTIFICATION_JOBS.maintenanceUpdate, {
        tenantId: 'tenant_A',
        maintenanceRequestId: 'mr_1',
        unitId: 'unit_001',
        status: 'IN_PROGRESS',
      }),
    );

    expect(notificationService.send).not.toHaveBeenCalled();
  });

  it('lease-expiration: resolves lease + contact and sends', async () => {
    (leases.findById as jest.Mock).mockResolvedValue({
      id: 'lease_1',
      endDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    });

    await processor.process(
      makeJob(NOTIFICATION_JOBS.leaseExpiration, {
        tenantId: 'tenant_A',
        leaseId: 'lease_1',
        tenantContactId: 'contact_001',
      }),
    );

    expect(notificationService.send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'LEASE_EXPIRATION',
        recipientEmail: 'renter@example.com',
        relatedId: 'lease_1',
      }),
    );
  });
});
