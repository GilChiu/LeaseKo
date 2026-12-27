import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { QueueConfig } from "../common/config/queue.config";
import { SYSTEM_CALLBACK_VERIFIER } from "../common/guards/system-callback-verifier.port";
import { JobHandlerRegistry } from "../common/jobs/job-handler.registry";
import { JOB_QUEUE, JobQueue } from "../common/jobs/job-queue.port";
import { InProcessJobQueue } from "./in-process-job-queue";
import { JobCallbackController } from "./presentation/job-callback.controller";
import { QStashJobQueue } from "./qstash-job-queue";
import { SystemCallbackVerifierService } from "./system-callback-verifier.service";

/**
 * QueuesModule — provides the global JOB_QUEUE port. QUEUE_DRIVER selects the
 * transport: "inprocess" (local/tests) or "qstash" (production).
 *
 * Architecture rules (NON-NEGOTIABLE per constitution IX):
 * - Application code enqueues via JOB_QUEUE, never via a queue library.
 * - Every job payload MUST include `tenantId`.
 * - All jobs MUST be idempotent.
 */
@Global()
@Module({
  controllers: [JobCallbackController],
  providers: [
    JobHandlerRegistry,
    {
      provide: JOB_QUEUE,
      inject: [ConfigService, JobHandlerRegistry],
      useFactory: (
        config: ConfigService,
        registry: JobHandlerRegistry,
      ): JobQueue => {
        const queue = config.getOrThrow<QueueConfig>("queue");
        return queue.driver === "qstash"
          ? QStashJobQueue.fromConfig(queue)
          : new InProcessJobQueue(registry);
      },
    },
    {
      provide: SYSTEM_CALLBACK_VERIFIER,
      useClass: SystemCallbackVerifierService,
    },
  ],
  exports: [JOB_QUEUE, JobHandlerRegistry, SYSTEM_CALLBACK_VERIFIER],
})
export class QueuesModule {}
