import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { Queue } from "bullmq";
import {
  BILLING_QUEUE,
  NOTIFICATIONS_QUEUE,
  QueueName,
} from "../../common/jobs/job-names";
import {
  EnqueueOptions,
  JobPayload,
  JobQueue,
} from "../../common/jobs/job-queue.port";

/**
 * BullMqJobQueue — JobQueue adapter backed by BullMQ/Redis.
 *
 * `dedupeKey` maps to BullMQ's custom jobId, which BullMQ ignores a second add
 * of while the first job is still retained. BullMQ rejects custom ids
 * containing ":", so those are replaced.
 */
@Injectable()
export class BullMqJobQueue implements JobQueue {
  private readonly queues: Record<QueueName, Queue>;

  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE) notifications: Queue,
    @InjectQueue(BILLING_QUEUE) billing: Queue,
  ) {
    this.queues = {
      [NOTIFICATIONS_QUEUE]: notifications,
      [BILLING_QUEUE]: billing,
    };
  }

  async enqueue<T extends JobPayload>(
    queue: QueueName,
    job: string,
    payload: T,
    options?: EnqueueOptions,
  ): Promise<void> {
    const jobId = options?.dedupeKey?.replace(/:/g, "-");
    await this.queues[queue].add(job, payload, jobId ? { jobId } : undefined);
  }
}
