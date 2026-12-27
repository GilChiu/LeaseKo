import { Controller, Get } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SystemCallback } from '../../../common/decorators/system-callback.decorator';
import { EnqueueInvoiceRemindersUseCase } from '../application/use-cases/enqueue-invoice-reminders.use-case';
import { EnqueueLeaseRemindersUseCase } from '../application/use-cases/enqueue-lease-reminders.use-case';

/**
 * ReminderCronController — daily reminder scans, called by Vercel Cron (GET,
 * schedule in apps/api/vercel.json) with `Authorization: Bearer $CRON_SECRET`.
 *
 * Spans all tenants by design; each job it enqueues is scoped to one tenant.
 * A repeated run is safe because the notifications processor de-duplicates.
 */
@ApiExcludeController()
@Controller('internal/cron')
export class ReminderCronController {
  constructor(
    private readonly invoiceReminders: EnqueueInvoiceRemindersUseCase,
    private readonly leaseReminders: EnqueueLeaseRemindersUseCase,
  ) {}

  @Get('reminders')
  @SystemCallback('cron')
  async run(): Promise<{ invoices: number; leases: number }> {
    const invoices = await this.invoiceReminders.execute();
    const leases = await this.leaseReminders.execute();
    return { invoices, leases };
  }
}
