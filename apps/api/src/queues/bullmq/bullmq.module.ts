import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import { ScheduleModule } from "@nestjs/schedule";
import type { RedisConfig } from "../../common/config/redis.config";
import { BILLING_QUEUE, NOTIFICATIONS_QUEUE } from "../../common/jobs/job-names";
import { JOB_QUEUE } from "../../common/jobs/job-queue.port";
import { BullMqJobQueue } from "./bullmq-job-queue";

/**
 * QueuesModule — wires the shared BullMQ connection (from REDIS_URL), the
 * in-process cron scheduler, and the global JOB_QUEUE port.
 *
 * Global (mirrors StorageModule): any use case can inject JOB_QUEUE without an
 * explicit import. Queue/job names live in common/jobs/job-names.ts.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution IX):
 * - Application code enqueues via JOB_QUEUE, never via BullMQ directly.
 * - Every job payload MUST include `tenantId`.
 * - All jobs MUST be idempotent.
 *
 * BullMQ connects lazily, so the app still boots when Redis is unavailable;
 * queue operations fail until Redis is up (`pnpm db:up`).
 */
@Global()
@Module({
  imports: [
    ScheduleModule.forRoot(),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const { url } = config.getOrThrow<RedisConfig>("redis");
        const redisUrl = new URL(url);
        return {
          connection: {
            host: redisUrl.hostname,
            port: Number(redisUrl.port || 6379),
            username: redisUrl.username || undefined,
            password: redisUrl.password || undefined,
          },
        };
      },
    }),
    BullModule.registerQueue(
      { name: NOTIFICATIONS_QUEUE },
      { name: BILLING_QUEUE },
    ),
  ],
  providers: [{ provide: JOB_QUEUE, useClass: BullMqJobQueue }],
  exports: [BullModule, JOB_QUEUE],
})
export class QueuesModule {}
