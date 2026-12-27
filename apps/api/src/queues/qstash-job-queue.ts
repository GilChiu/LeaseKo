import { Client } from "@upstash/qstash";
import type { QueueConfig } from "../common/config/queue.config";
import type { QueueName } from "../common/jobs/job-names";
import type {
  EnqueueOptions,
  JobPayload,
  JobQueue,
} from "../common/jobs/job-queue.port";

export const JOB_CALLBACK_PATH = "/api/v1/internal/jobs";

/**
 * QStashJobQueue — JobQueue adapter for serverless. QStash stores the message
 * and POSTs it, signed, to JobCallbackController, retrying on non-2xx.
 */
export class QStashJobQueue implements JobQueue {
  constructor(
    private readonly client: Pick<Client, "publishJSON">,
    private readonly callbackBaseUrl: string,
  ) {}

  static fromConfig(config: QueueConfig): QStashJobQueue {
    return new QStashJobQueue(
      new Client({ token: config.qstashToken, baseUrl: config.qstashUrl }),
      config.callbackBaseUrl,
    );
  }

  async enqueue<T extends JobPayload>(
    queue: QueueName,
    job: string,
    payload: T,
    options?: EnqueueOptions,
  ): Promise<void> {
    await this.client.publishJSON({
      url: `${this.callbackBaseUrl}${JOB_CALLBACK_PATH}/${queue}`,
      body: { job, payload },
      ...(options?.dedupeKey
        ? { deduplicationId: options.dedupeKey.replace(/:/g, "-") }
        : {}),
    });
  }
}
