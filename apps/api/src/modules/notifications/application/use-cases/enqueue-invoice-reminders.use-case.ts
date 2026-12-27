import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../../common/jobs/job-names';
import { JOB_QUEUE, JobQueue } from '../../../../common/jobs/job-queue.port';
import {
  INVOICE_REPOSITORY,
  InvoiceRepository,
} from '../../../invoices/application/repositories/invoice.repository';

const REMINDER_WINDOW_DAYS = 3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * EnqueueInvoiceRemindersUseCase (US 26.1) — scans for PENDING/OVERDUE invoices
 * due within the reminder window and enqueues one `invoice-reminder` job each.
 *
 * Transport-agnostic: triggered daily by ReminderCronTrigger (infrastructure).
 * Spans all tenants by design (a system job); each enqueued job is scoped to
 * exactly one tenant. The processor de-duplicates, so re-runs are safe.
 */
@Injectable()
export class EnqueueInvoiceRemindersUseCase {
  private readonly logger = new Logger(EnqueueInvoiceRemindersUseCase.name);

  constructor(
    @Inject(INVOICE_REPOSITORY)
    private readonly invoices: InvoiceRepository,
    @Inject(JOB_QUEUE)
    private readonly jobs: JobQueue,
  ) {}

  /** Returns the number of reminder jobs enqueued. */
  async execute(): Promise<number> {
    const before = new Date(Date.now() + REMINDER_WINDOW_DAYS * MS_PER_DAY);
    const due = await this.invoices.findPendingDueBefore(before);
    for (const invoice of due) {
      await this.jobs.enqueue(
        NOTIFICATIONS_QUEUE,
        NOTIFICATION_JOBS.invoiceReminder,
        {
          tenantId: invoice.tenantId,
          invoiceId: invoice.id,
          tenantContactId: invoice.tenantContactId,
        },
      );
    }
    this.logger.log(`Enqueued ${due.length} invoice reminder(s).`);
    return due.length;
  }
}
