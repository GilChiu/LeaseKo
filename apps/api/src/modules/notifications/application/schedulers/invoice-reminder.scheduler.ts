import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../../queues/bullmq/bullmq.module';
import {
  INVOICE_REPOSITORY,
  InvoiceRepository,
} from '../../../invoices/application/repositories/invoice.repository';

const REMINDER_WINDOW_DAYS = 3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * InvoiceReminderScheduler (US 26.1) — daily scan that enqueues an
 * `invoice-reminder` job for every PENDING/OVERDUE invoice due within the
 * reminder window. The processor de-duplicates, so re-runs are safe.
 */
@Injectable()
export class InvoiceReminderScheduler {
  private readonly logger = new Logger(InvoiceReminderScheduler.name);

  constructor(
    @Inject(INVOICE_REPOSITORY)
    private readonly invoices: InvoiceRepository,
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly queue: Queue,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async scan(): Promise<void> {
    const before = new Date(Date.now() + REMINDER_WINDOW_DAYS * MS_PER_DAY);
    const due = await this.invoices.findPendingDueBefore(before);
    for (const invoice of due) {
      await this.queue.add(NOTIFICATION_JOBS.invoiceReminder, {
        tenantId: invoice.tenantId,
        invoiceId: invoice.id,
        tenantContactId: invoice.tenantContactId,
      });
    }
    this.logger.log(`Enqueued ${due.length} invoice reminder(s).`);
  }
}
