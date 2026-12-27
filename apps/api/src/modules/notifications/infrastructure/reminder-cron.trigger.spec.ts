import { ReminderCronTrigger } from './reminder-cron.trigger';
import { EnqueueInvoiceRemindersUseCase } from '../application/use-cases/enqueue-invoice-reminders.use-case';
import { EnqueueLeaseRemindersUseCase } from '../application/use-cases/enqueue-lease-reminders.use-case';

describe('ReminderCronTrigger', () => {
  const invoiceReminders = {
    execute: jest.fn(),
  } as unknown as EnqueueInvoiceRemindersUseCase;
  const leaseReminders = {
    execute: jest.fn(),
  } as unknown as EnqueueLeaseRemindersUseCase;

  let trigger: ReminderCronTrigger;

  beforeEach(() => {
    jest.clearAllMocks();
    trigger = new ReminderCronTrigger(invoiceReminders, leaseReminders);
  });

  it('runs the invoice reminder use case on the invoice schedule only', async () => {
    await trigger.invoiceReminderScan();

    expect(invoiceReminders.execute).toHaveBeenCalledTimes(1);
    expect(leaseReminders.execute).not.toHaveBeenCalled();
  });

  it('runs the lease reminder use case on the lease schedule only', async () => {
    await trigger.leaseReminderScan();

    expect(leaseReminders.execute).toHaveBeenCalledTimes(1);
    expect(invoiceReminders.execute).not.toHaveBeenCalled();
  });
});
