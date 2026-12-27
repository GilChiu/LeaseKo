import { Injectable, Logger } from "@nestjs/common";
import { JobHandlerRegistry } from "../common/jobs/job-handler.registry";
import type { QueueName } from "../common/jobs/job-names";
import type { JobPayload, JobQueue } from "../common/jobs/job-queue.port";

/**
 * InProcessJobQueue — runs jobs in this process right after enqueue. For local
 * development and tests only: no retries, no dedupe, and jobs die with the
 * process, which is why config validation rejects it in production.
 */
@Injectable()
export class InProcessJobQueue implements JobQueue {
  private readonly logger = new Logger(InProcessJobQueue.name);

  constructor(private readonly registry: JobHandlerRegistry) {}

  async enqueue<T extends JobPayload>(
    queue: QueueName,
    job: string,
    payload: T,
  ): Promise<void> {
    // Same JSON round-trip as a real transport, so local behaviour matches.
    const data: unknown = JSON.parse(JSON.stringify(payload));
    setImmediate(() => {
      this.registry
        .dispatch(queue, { name: job, data })
        .catch((err: unknown) =>
          this.logger.error(
            `Job ${queue}/${job} failed for tenant ${payload.tenantId}: ${String(err)}`,
          ),
        );
    });
  }
}
