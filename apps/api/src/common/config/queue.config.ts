import { registerAs } from "@nestjs/config";

export interface QueueConfig {
  driver: string;
  /** Public origin of this API; QStash posts job callbacks here. */
  callbackBaseUrl: string;
  qstashUrl?: string;
  qstashToken: string;
  qstashCurrentSigningKey: string;
  qstashNextSigningKey: string;
  cronSecret: string;
}

export const queueConfig = registerAs(
  "queue",
  (): QueueConfig => ({
    driver: process.env.QUEUE_DRIVER ?? "inprocess",
    callbackBaseUrl: (process.env.API_PUBLIC_URL ?? "").replace(/\/+$/, ""),
    qstashUrl: process.env.QSTASH_URL || undefined,
    qstashToken: process.env.QSTASH_TOKEN ?? "",
    qstashCurrentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY ?? "",
    qstashNextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY ?? "",
    cronSecret: process.env.CRON_SECRET ?? "",
  }),
);
