import { Queue } from 'bullmq';
import { InvoiceReminderScheduler } from './invoice-reminder.scheduler';
import { InvoiceRepository } from '../../../invoices/application/repositories/invoice.repository';
import { Invoice } from '../../../invoices/domain/entities/invoice.entity';
import { NOTIFICATION_JOBS } from '../../../../queues/bullmq/bullmq.module';

const invoice = (id: string, tenantId: string): Invoice => ({
  id,
  tenantId,
  leaseId: 'lease_001',
  tenantContactId: 'contact_001',
  invoiceNumber: 'INV-1',
  dueDate: new Date(),
  amount: 1000,
  notes: null,
  status: 'PENDING',
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('InvoiceReminderScheduler', () => {
  const invoices = {
    findPendingDueBefore: jest.fn(),
  } as unknown as InvoiceRepository;
  const queue = { add: jest.fn() } as unknown as Queue;

  let scheduler: InvoiceReminderScheduler;

  beforeEach(() => {
    jest.clearAllMocks();
    scheduler = new InvoiceReminderScheduler(invoices, queue);
  });

  it('enqueues one invoice-reminder job per due invoice', async () => {
    (invoices.findPendingDueBefore as jest.Mock).mockResolvedValue([
      invoice('inv_1', 'tenant_A'),
      invoice('inv_2', 'tenant_B'),
    ]);

    await scheduler.scan();

    expect(queue.add).toHaveBeenCalledTimes(2);
    expect(queue.add).toHaveBeenCalledWith(NOTIFICATION_JOBS.invoiceReminder, {
      tenantId: 'tenant_A',
      invoiceId: 'inv_1',
      tenantContactId: 'contact_001',
    });
  });

  it('enqueues nothing when no invoices are due', async () => {
    (invoices.findPendingDueBefore as jest.Mock).mockResolvedValue([]);

    await scheduler.scan();

    expect(queue.add).not.toHaveBeenCalled();
  });
});
