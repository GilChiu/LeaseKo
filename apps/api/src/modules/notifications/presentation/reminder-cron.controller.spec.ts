import { SYSTEM_CALLBACK_KEY } from '../../../common/decorators/system-callback.decorator';
import { EnqueueInvoiceRemindersUseCase } from '../application/use-cases/enqueue-invoice-reminders.use-case';
import { EnqueueLeaseRemindersUseCase } from '../application/use-cases/enqueue-lease-reminders.use-case';
import { ReminderCronController } from './reminder-cron.controller';

describe('ReminderCronController', () => {
  it('runs both scans and reports the counts', async () => {
    const controller = new ReminderCronController(
      {
        execute: jest.fn().mockResolvedValue(2),
      } as unknown as EnqueueInvoiceRemindersUseCase,
      {
        execute: jest.fn().mockResolvedValue(1),
      } as unknown as EnqueueLeaseRemindersUseCase,
    );
    await expect(controller.run()).resolves.toEqual({ invoices: 2, leases: 1 });
  });

  it('is restricted to the cron caller', () => {
    expect(
      Reflect.getMetadata(
        SYSTEM_CALLBACK_KEY,
        ReminderCronController.prototype.run,
      ),
    ).toBe('cron');
  });
});
