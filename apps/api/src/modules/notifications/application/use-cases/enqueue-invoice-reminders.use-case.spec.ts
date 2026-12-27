import { EnqueueInvoiceRemindersUseCase } from './enqueue-invoice-reminders.use-case';
import { InvoiceRepository } from '../../../invoices/application/repositories/invoice.repository';
import { Invoice } from '../../../invoices/domain/entities/invoice.entity';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../../common/jobs/job-names';
import { JobQueue } from '../../../../common/jobs/job-queue.port';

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

describe('EnqueueInvoiceRemindersUseCase', () => {
  const invoices = {
    findPendingDueBefore: jest.fn(),
  } as unknown as InvoiceRepository;
  const jobs: JobQueue = { enqueue: jest.fn() };

  let useCase: EnqueueInvoiceRemindersUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new EnqueueInvoiceRemindersUseCase(invoices, jobs);
  });

  it('enqueues one invoice-reminder job per due invoice, each scoped to its tenant', async () => {
    (invoices.findPendingDueBefore as jest.Mock).mockResolvedValue([
      invoice('inv_1', 'tenant_A'),
      invoice('inv_2', 'tenant_B'),
    ]);

    await expect(useCase.execute()).resolves.toBe(2);

    expect(jobs.enqueue).toHaveBeenCalledTimes(2);
    expect(jobs.enqueue).toHaveBeenCalledWith(
      NOTIFICATIONS_QUEUE,
      NOTIFICATION_JOBS.invoiceReminder,
      { tenantId: 'tenant_A', invoiceId: 'inv_1', tenantContactId: 'contact_001' },
    );
    expect(jobs.enqueue).toHaveBeenCalledWith(
      NOTIFICATIONS_QUEUE,
      NOTIFICATION_JOBS.invoiceReminder,
      { tenantId: 'tenant_B', invoiceId: 'inv_2', tenantContactId: 'contact_001' },
    );
  });

  it('enqueues nothing when no invoices are due', async () => {
    (invoices.findPendingDueBefore as jest.Mock).mockResolvedValue([]);

    await expect(useCase.execute()).resolves.toBe(0);

    expect(jobs.enqueue).not.toHaveBeenCalled();
  });
});
