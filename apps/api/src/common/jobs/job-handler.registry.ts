import { Injectable, NotFoundException } from "@nestjs/common";
import type { QueueName } from "./job-names";

/** One delivered job, independent of the transport that delivered it. */
export interface JobMessage<T = unknown> {
  name: string;
  data: T;
}

/** Consumes one queue. Delivery is at-least-once: handlers MUST be idempotent. */
export interface JobHandler {
  process(job: JobMessage): Promise<void>;
}

/**
 * JobHandlerRegistry — maps each queue to its handler. Handlers register
 * themselves on module init; transports deliver through dispatch().
 */
@Injectable()
export class JobHandlerRegistry {
  private readonly handlers = new Map<string, JobHandler>();

  register(queue: QueueName, handler: JobHandler): void {
    this.handlers.set(queue, handler);
  }

  async dispatch(queue: string, job: JobMessage): Promise<void> {
    const handler = this.handlers.get(queue);
    if (!handler) {
      throw new NotFoundException(`No handler for queue "${queue}".`);
    }
    await handler.process(job);
  }
}
