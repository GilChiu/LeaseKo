import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  NOTIFICATIONS_QUEUE,
  NOTIFICATION_JOBS,
} from '../../../../queues/bullmq/bullmq.module';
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
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly notificationsQueue: Queue,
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
      await this.notificationsQueue.add(NOTIFICATION_JOBS.maintenanceUpdate, {
        tenantId: request.tenantId,
        maintenanceRequestId: request.id,
        unitId: request.unitId,
        status: request.status,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      this.logger.warn(
        `Failed to enqueue maintenance-update notification for ${request.id}: ${message}`,
      );
    }

    return request;
  }
}
