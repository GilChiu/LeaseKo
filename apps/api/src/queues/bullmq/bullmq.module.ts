import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import { ScheduleModule } from "@nestjs/schedule";
import type { RedisConfig } from "../../common/config/redis.config";

/** The queue used for all outbound notification jobs (Epic 26). */
export const NOTIFICATIONS_QUEUE = "notifications";

/** Job names on the notifications queue (shared by producers + the processor). */
export const NOTIFICATION_JOBS = {
  invoiceReminder: "invoice-reminder",
  maintenanceUpdate: "maintenance-update",
  leaseExpiration: "lease-expiration",
} as const;

/**
 * QueuesModule — wires the shared BullMQ connection (from REDIS_URL) and the
 * in-process cron scheduler.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - Every BullMQ job payload MUST include `tenantId`.
 * - All jobs MUST be idempotent.
 * - Heavy/non-critical operations MUST be offloaded to queues, not handled inline.
 *
 * BullMQ connects lazily, so the app still boots when Redis is unavailable;
 * queue operations fail until Redis is up (`pnpm db:up`).
 */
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
  ],
  exports: [BullModule],
})
export class QueuesModule {}
