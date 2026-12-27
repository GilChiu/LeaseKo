import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../../common/jobs/job-names';
import { JOB_QUEUE, JobQueue } from '../../../../common/jobs/job-queue.port';
import {
  MAINTENANCE_REQUEST_REPOSITORY,
  MaintenanceRequestRepository,
} from '../repositories/maintenance-request.repository';
import {
  MaintenanceRequest,
  MaintenanceStatus,
} from '../../domain/entities/maintenance-request.entity';

export interface UpdateMaintenanceStatusUseCaseInput {
  id: string;
  tenantId: string;
  status: MaintenanceStatus;
}

@Injectable()
export class UpdateMaintenanceStatusUseCase {
  private readonly logger = new Logger(UpdateMaintenanceStatusUseCase.name);

  constructor(
    @Inject(MAINTENANCE_REQUEST_REPOSITORY)
    private readonly maintenanceRequests: MaintenanceRequestRepository,
    @Inject(JOB_QUEUE)
    private readonly jobs: JobQueue,
  ) {}

  async execute(
    input: UpdateMaintenanceStatusUseCaseInput,
  ): Promise<MaintenanceRequest> {
    const request = await this.maintenanceRequests.updateStatus(
      input.id,
      input.tenantId,
      input.status,
    );

    if (!request) {
      throw new NotFoundException('Maintenance request not found.');
    }

    // Best-effort: notify the renter of the status change. A queue failure must
    // never fail the status update itself (Epic 26.2).
    try {
      await this.jobs.enqueue(
        NOTIFICATIONS_QUEUE,
        NOTIFICATION_JOBS.maintenanceUpdate,
        {
          tenantId: request.tenantId,
          maintenanceRequestId: request.id,
          unitId: request.unitId,
          status: request.status,
        },
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      this.logger.warn(
        `Failed to enqueue maintenance-update notification for ${request.id}: ${message}`,
      );
    }

    return request;
  }
}
