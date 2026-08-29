import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../../queues/bullmq/bullmq.module';
import {
  LEASE_REPOSITORY,
  LeaseRepository,
} from '../../../leases/application/repositories/lease.repository';

const REMINDER_WINDOW_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * LeaseReminderScheduler (US 26.3) — daily scan that enqueues a
 * `lease-expiration` job for every ACTIVE lease expiring within the reminder
 * window (covers expiration + upcoming-renewal messaging). The processor
 * de-duplicates, so re-runs are safe.
 */
@Injectable()
export class LeaseReminderScheduler {
  private readonly logger = new Logger(LeaseReminderScheduler.name);

  constructor(
    @Inject(LEASE_REPOSITORY)
    private readonly leases: LeaseRepository,
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly queue: Queue,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async scan(): Promise<void> {
    const before = new Date(Date.now() + REMINDER_WINDOW_DAYS * MS_PER_DAY);
    const expiring = await this.leases.findActiveExpiringBefore(before);
    for (const lease of expiring) {
      await this.queue.add(NOTIFICATION_JOBS.leaseExpiration, {
        tenantId: lease.tenantId,
        leaseId: lease.id,
        tenantContactId: lease.tenantContactId,
      });
    }
    this.logger.log(`Enqueued ${expiring.length} lease reminder(s).`);
  }
}
