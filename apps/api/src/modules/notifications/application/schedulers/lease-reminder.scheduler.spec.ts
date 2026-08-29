import { Queue } from 'bullmq';
import { LeaseReminderScheduler } from './lease-reminder.scheduler';
import { LeaseRepository } from '../../../leases/application/repositories/lease.repository';
import { Lease } from '../../../leases/domain/entities/lease.entity';
import { NOTIFICATION_JOBS } from '../../../../queues/bullmq/bullmq.module';

const lease = (id: string, tenantId: string): Lease => ({
  id,
  tenantId,
  propertyId: 'prop_001',
  unitId: 'unit_001',
  tenantContactId: 'contact_001',
  status: 'ACTIVE',
  startDate: new Date(),
  endDate: new Date(),
  monthlyRent: 1000,
  depositAmount: null,
  notes: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('LeaseReminderScheduler', () => {
  const leases = {
    findActiveExpiringBefore: jest.fn(),
  } as unknown as LeaseRepository;
  const queue = { add: jest.fn() } as unknown as Queue;

  let scheduler: LeaseReminderScheduler;

  beforeEach(() => {
    jest.clearAllMocks();
    scheduler = new LeaseReminderScheduler(leases, queue);
  });

  it('enqueues one lease-expiration job per expiring lease', async () => {
    (leases.findActiveExpiringBefore as jest.Mock).mockResolvedValue([
      lease('lease_1', 'tenant_A'),
    ]);

    await scheduler.scan();

    expect(queue.add).toHaveBeenCalledWith(NOTIFICATION_JOBS.leaseExpiration, {
      tenantId: 'tenant_A',
      leaseId: 'lease_1',
      tenantContactId: 'contact_001',
    });
  });

  it('enqueues nothing when no leases are expiring', async () => {
    (leases.findActiveExpiringBefore as jest.Mock).mockResolvedValue([]);

    await scheduler.scan();

    expect(queue.add).not.toHaveBeenCalled();
  });
});
