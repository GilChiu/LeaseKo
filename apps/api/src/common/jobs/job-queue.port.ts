import type { QueueName } from "./job-names";

/**
 * JobQueue port — the only way application code hands work to the background.
 *
 * Constitution IX (v1.1.0): the queue transport (BullMQ today; QStash /
 * platform cron planned) is an infrastructure detail. Use cases inject
 * JOB_QUEUE and MUST NOT import a queue library directly.
 */
export const JOB_QUEUE = Symbol("JOB_QUEUE");

/**
 * Every job payload carries the tenant it belongs to. `userId` is the acting
 * user when there is one; system-triggered jobs (crons, webhooks) have none.
 */
export interface JobPayload {
  tenantId: string;
  userId?: string;
}

export interface EnqueueOptions {
  /**
   * Stable identity for this unit of work. A transport that supports
   * deduplication drops a second enqueue with the same key. Handlers must
   * still be idempotent: dedupe is best-effort, not a guarantee.
   */
  dedupeKey?: string;
}

export interface JobQueue {
  enqueue<T extends JobPayload>(
    queue: QueueName,
    job: string,
    payload: T,
    options?: EnqueueOptions,
  ): Promise<void>;
}
