import { Queue } from "bullmq";
import { BullMqJobQueue } from "./bullmq-job-queue";
import { BILLING_QUEUE, NOTIFICATIONS_QUEUE } from "../../common/jobs/job-names";

describe("BullMqJobQueue", () => {
  const notifications = { add: jest.fn() } as unknown as Queue;
  const billing = { add: jest.fn() } as unknown as Queue;

  let adapter: BullMqJobQueue;

  beforeEach(() => {
    jest.clearAllMocks();
    adapter = new BullMqJobQueue(notifications, billing);
  });

  it("routes a job to the named queue with its payload", async () => {
    await adapter.enqueue(NOTIFICATIONS_QUEUE, "invoice-reminder", {
      tenantId: "tenant_A",
    });

    expect(notifications.add).toHaveBeenCalledWith(
      "invoice-reminder",
      { tenantId: "tenant_A" },
      undefined,
    );
    expect(billing.add).not.toHaveBeenCalled();
  });

  it("maps dedupeKey to a BullMQ jobId", async () => {
    await adapter.enqueue(
      BILLING_QUEUE,
      "process-webhook-event",
      { tenantId: "tenant_A" },
      { dedupeKey: "evt_123" },
    );

    expect(billing.add).toHaveBeenCalledWith(
      "process-webhook-event",
      { tenantId: "tenant_A" },
      { jobId: "evt_123" },
    );
  });

  // BullMQ rejects custom job ids containing ":".
  it("replaces ':' in the dedupeKey", async () => {
    await adapter.enqueue(
      BILLING_QUEUE,
      "process-webhook-event",
      { tenantId: "tenant_A" },
      { dedupeKey: "stripe:evt_123" },
    );

    expect(billing.add).toHaveBeenCalledWith(
      "process-webhook-event",
      { tenantId: "tenant_A" },
      { jobId: "stripe-evt_123" },
    );
  });

  it("propagates transport errors to the caller", async () => {
    (notifications.add as jest.Mock).mockRejectedValueOnce(
      new Error("redis down"),
    );

    await expect(
      adapter.enqueue(NOTIFICATIONS_QUEUE, "invoice-reminder", {
        tenantId: "tenant_A",
      }),
    ).rejects.toThrow("redis down");
  });
});
