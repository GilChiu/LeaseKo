import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../../common/jobs/job-names';
import { JOB_QUEUE, JobQueue } from '../../../../common/jobs/job-queue.port';
import {
  LEASE_REPOSITORY,
  LeaseRepository,
} from '../../../leases/application/repositories/lease.repository';

const REMINDER_WINDOW_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * EnqueueLeaseRemindersUseCase (US 26.3) — scans for ACTIVE leases expiring
 * within the reminder window and enqueues one `lease-expiration` job each
 * (covers expiration + upcoming-renewal messaging).
 *
 * Transport-agnostic: triggered daily by ReminderCronTrigger (infrastructure).
 * Spans all tenants by design (a system job); each enqueued job is scoped to
 * exactly one tenant. The processor de-duplicates, so re-runs are safe.
 */
@Injectable()
export class EnqueueLeaseRemindersUseCase {
  private readonly logger = new Logger(EnqueueLeaseRemindersUseCase.name);

  constructor(
    @Inject(LEASE_REPOSITORY)
    private readonly leases: LeaseRepository,
    @Inject(JOB_QUEUE)
    private readonly jobs: JobQueue,
  ) {}

  /** Returns the number of reminder jobs enqueued. */
  async execute(): Promise<number> {
    const before = new Date(Date.now() + REMINDER_WINDOW_DAYS * MS_PER_DAY);
    const expiring = await this.leases.findActiveExpiringBefore(before);
    for (const lease of expiring) {
      await this.jobs.enqueue(
        NOTIFICATIONS_QUEUE,
        NOTIFICATION_JOBS.leaseExpiration,
        {
          tenantId: lease.tenantId,
          leaseId: lease.id,
          tenantContactId: lease.tenantContactId,
        },
      );
    }
    this.logger.log(`Enqueued ${expiring.length} lease reminder(s).`);
    return expiring.length;
  }
}
