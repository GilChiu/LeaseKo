import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EnqueueInvoiceRemindersUseCase } from '../application/use-cases/enqueue-invoice-reminders.use-case';
import { EnqueueLeaseRemindersUseCase } from '../application/use-cases/enqueue-lease-reminders.use-case';

/**
 * ReminderCronTrigger — the in-process schedule for the daily reminder scans.
 *
 * Infrastructure only: it owns *when* the scans run, the use cases own *what*
 * they do. On serverless this class is replaced by platform-cron endpoints that
 * call the same use cases.
 */
@Injectable()
export class ReminderCronTrigger {
  constructor(
    private readonly invoiceReminders: EnqueueInvoiceRemindersUseCase,
    private readonly leaseReminders: EnqueueLeaseRemindersUseCase,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async invoiceReminderScan(): Promise<void> {
    await this.invoiceReminders.execute();
  }

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async leaseReminderScan(): Promise<void> {
    await this.leaseReminders.execute();
  }
}
