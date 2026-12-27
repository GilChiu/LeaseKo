import { createHash, createHmac } from "crypto";
import { RawBodyRequest } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import type { QueueConfig } from "../common/config/queue.config";
import { SystemCallbackVerifierService } from "./system-callback-verifier.service";

const PATH = "/api/v1/internal/jobs/billing";
const BASE = "https://api.example.com";
const BODY = JSON.stringify({ job: "x", payload: { tenantId: "tenant_A" } });

const b64 = (value: string | Buffer) =>
  Buffer.from(value).toString("base64url");

/** Signs the way QStash does: an HS256 JWT carrying the body hash. */
function sign(key: string, url = `${BASE}${PATH}`, body = BODY): string {
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const claims = b64(
    JSON.stringify({
      iss: "Upstash",
      sub: url,
      exp: now + 300,
      nbf: now - 10,
      iat: now,
      jti: "jwt_1",
      body: createHash("sha256").update(body).digest("base64url"),
    }),
  );
  const mac = createHmac("sha256", key)
    .update(`${head}.${claims}`)
    .digest("base64url");
  return `${head}.${claims}.${mac}`;
}

function request(
  headers: Record<string, string>,
  body: string | null = BODY,
): RawBodyRequest<Request> {
  return {
    headers,
    originalUrl: PATH,
    rawBody: body === null ? undefined : Buffer.from(body),
  } as unknown as RawBodyRequest<Request>;
}

function verifier(overrides: Partial<QueueConfig> = {}) {
  const config: QueueConfig = {
    driver: "qstash",
    callbackBaseUrl: BASE,
    qstashToken: "token",
    qstashCurrentSigningKey: "current",
    qstashNextSigningKey: "next",
    cronSecret: "cron-secret-long-enough",
    ...overrides,
  };
  return new SystemCallbackVerifierService({
    getOrThrow: () => config,
  } as unknown as ConfigService);
}

describe("SystemCallbackVerifierService", () => {
  describe("qstash", () => {
    it.each(["current", "next"])("accepts the %s signing key", async (key) => {
      const req = request({ "upstash-signature": sign(key) });
      await expect(verifier().verify("qstash", req)).resolves.toBe(true);
    });

    it.each([
      ["a foreign key", { "upstash-signature": sign("attacker") }, BODY],
      [
        "a tampered body",
        { "upstash-signature": sign("current") },
        BODY.replace("tenant_A", "tenant_B"),
      ],
      [
        "a signature for another URL",
        { "upstash-signature": sign("current", `${BASE}/other`) },
        BODY,
      ],
      ["a missing signature", {}, BODY],
      ["a missing body", { "upstash-signature": sign("current") }, null],
    ])("rejects %s", async (_name, headers, body) => {
      const req = request(headers as Record<string, string>, body);
      await expect(verifier().verify("qstash", req)).resolves.toBe(false);
    });

    it("fails closed when signing keys are not configured", async () => {
      const service = verifier({
        qstashCurrentSigningKey: "",
        qstashNextSigningKey: "",
      });
      const req = request({ "upstash-signature": sign("") });
      await expect(service.verify("qstash", req)).resolves.toBe(false);
    });
  });

  describe("cron", () => {
    it("accepts the exact bearer secret", async () => {
      const req = request({ authorization: "Bearer cron-secret-long-enough" });
      await expect(verifier().verify("cron", req)).resolves.toBe(true);
    });

    it.each([{ authorization: "Bearer wrong" }, {}])(
      "rejects %j",
      async (headers) => {
        const req = request(headers as Record<string, string>);
        await expect(verifier().verify("cron", req)).resolves.toBe(false);
      },
    );

    it("fails closed when no secret is configured", async () => {
      const req = request({ authorization: "Bearer " });
      await expect(
        verifier({ cronSecret: "" }).verify("cron", req),
      ).resolves.toBe(false);
    });
  });
});
