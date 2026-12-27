import { EnqueueLeaseRemindersUseCase } from './enqueue-lease-reminders.use-case';
import { LeaseRepository } from '../../../leases/application/repositories/lease.repository';
import { Lease } from '../../../leases/domain/entities/lease.entity';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../../common/jobs/job-names';
import { JobQueue } from '../../../../common/jobs/job-queue.port';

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

describe('EnqueueLeaseRemindersUseCase', () => {
  const leases = {
    findActiveExpiringBefore: jest.fn(),
  } as unknown as LeaseRepository;
  const jobs: JobQueue = { enqueue: jest.fn() };

  let useCase: EnqueueLeaseRemindersUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    useCase = new EnqueueLeaseRemindersUseCase(leases, jobs);
  });

  it('enqueues one lease-expiration job per expiring lease', async () => {
    (leases.findActiveExpiringBefore as jest.Mock).mockResolvedValue([
      lease('lease_1', 'tenant_A'),
    ]);

    await expect(useCase.execute()).resolves.toBe(1);

    expect(jobs.enqueue).toHaveBeenCalledWith(
      NOTIFICATIONS_QUEUE,
      NOTIFICATION_JOBS.leaseExpiration,
      { tenantId: 'tenant_A', leaseId: 'lease_1', tenantContactId: 'contact_001' },
    );
  });

  it('enqueues nothing when no leases are expiring', async () => {
    (leases.findActiveExpiringBefore as jest.Mock).mockResolvedValue([]);

    await expect(useCase.execute()).resolves.toBe(0);

    expect(jobs.enqueue).not.toHaveBeenCalled();
  });
});
