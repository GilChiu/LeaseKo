import { BadRequestException, NotFoundException } from "@nestjs/common";
import { JobHandlerRegistry } from "../common/jobs/job-handler.registry";
import { BILLING_QUEUE, NOTIFICATIONS_QUEUE } from "../common/jobs/job-names";
import { InProcessJobQueue } from "./in-process-job-queue";
import { JobCallbackController } from "./presentation/job-callback.controller";
import { QStashJobQueue } from "./qstash-job-queue";

const nextTick = () => new Promise((resolve) => setImmediate(resolve));

describe("QStashJobQueue", () => {
  const publishJSON = jest.fn();
  const queue = new QStashJobQueue({ publishJSON }, "https://api.example.com");

  beforeEach(() => jest.resetAllMocks());

  it("publishes to the queue's callback URL", async () => {
    await queue.enqueue(NOTIFICATIONS_QUEUE, "invoice-reminder", {
      tenantId: "tenant_A",
    });
    expect(publishJSON).toHaveBeenCalledWith({
      url: "https://api.example.com/api/v1/internal/jobs/notifications",
      body: { job: "invoice-reminder", payload: { tenantId: "tenant_A" } },
    });
  });

  it("maps dedupeKey to a deduplication id", async () => {
    await queue.enqueue(
      BILLING_QUEUE,
      "process-webhook-event",
      { tenantId: "tenant_A" },
      { dedupeKey: "stripe:evt_1" },
    );
    expect(publishJSON).toHaveBeenCalledWith(
      expect.objectContaining({ deduplicationId: "stripe-evt_1" }),
    );
  });

  it("propagates publish errors to the caller", async () => {
    publishJSON.mockRejectedValue(new Error("qstash down"));
    await expect(
      queue.enqueue(BILLING_QUEUE, "x", { tenantId: "tenant_A" }),
    ).rejects.toThrow("qstash down");
  });
});

describe("InProcessJobQueue", () => {
  it("delivers a JSON copy to the registered handler", async () => {
    const registry = new JobHandlerRegistry();
    const handler = { process: jest.fn().mockResolvedValue(undefined) };
    registry.register(BILLING_QUEUE, handler);

    await new InProcessJobQueue(registry).enqueue(BILLING_QUEUE, "job", {
      tenantId: "tenant_A",
      at: new Date("2026-01-01T00:00:00.000Z"),
    } as { tenantId: string });
    await nextTick();

    expect(handler.process).toHaveBeenCalledWith({
      name: "job",
      data: { tenantId: "tenant_A", at: "2026-01-01T00:00:00.000Z" },
    });
  });

  it("does not fail the caller when the handler fails", async () => {
    const queue = new InProcessJobQueue(new JobHandlerRegistry());
    jest.spyOn(queue["logger"], "error").mockImplementation();
    await expect(
      queue.enqueue(BILLING_QUEUE, "job", { tenantId: "tenant_A" }),
    ).resolves.toBeUndefined();
    await nextTick();
    await nextTick();
    expect(queue["logger"].error).toHaveBeenCalled();
  });
});

describe("JobCallbackController", () => {
  const registry = new JobHandlerRegistry();
  const handler = { process: jest.fn() };
  registry.register(BILLING_QUEUE, handler);
  const controller = new JobCallbackController(registry);
  const dto = { job: "job", payload: { tenantId: "tenant_A" } };

  beforeEach(() => jest.resetAllMocks());

  it("dispatches to the queue's handler", async () => {
    await controller.deliver(BILLING_QUEUE, dto);
    expect(handler.process).toHaveBeenCalledWith({
      name: "job",
      data: dto.payload,
    });
  });

  it("rejects a payload without tenantId", async () => {
    await expect(
      controller.deliver(BILLING_QUEUE, { job: "job", payload: {} }),
    ).rejects.toThrow(BadRequestException);
    expect(handler.process).not.toHaveBeenCalled();
  });

  it("rejects an unknown queue", async () => {
    await expect(controller.deliver("nope", dto)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("surfaces handler errors so QStash retries", async () => {
    handler.process.mockRejectedValue(new Error("db down"));
    await expect(controller.deliver(BILLING_QUEUE, dto)).rejects.toThrow(
      "db down",
    );
  });
});
