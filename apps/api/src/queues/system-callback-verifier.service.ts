import { createHash, timingSafeEqual } from "crypto";
import { Injectable, RawBodyRequest } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Receiver } from "@upstash/qstash";
import type { Request } from "express";
import type { QueueConfig } from "../common/config/queue.config";
import type { SystemCallbackKind } from "../common/decorators/system-callback.decorator";
import type { SystemCallbackVerifier } from "../common/guards/system-callback-verifier.port";

/**
 * Verifies machine callers. Fails closed: a missing secret, header or body is a
 * rejection, so an unconfigured environment exposes nothing.
 */
@Injectable()
export class SystemCallbackVerifierService implements SystemCallbackVerifier {
  private readonly config: QueueConfig;

  constructor(config: ConfigService) {
    this.config = config.getOrThrow<QueueConfig>("queue");
  }

  async verify(
    kind: SystemCallbackKind,
    request: RawBodyRequest<Request>,
  ): Promise<boolean> {
    switch (kind) {
      case "cron":
        return this.verifyCron(request);
      case "qstash":
        return this.verifyQStash(request);
      default:
        return false;
    }
  }

  private verifyCron(request: Request): boolean {
    const { cronSecret } = this.config;
    const header = request.headers.authorization;
    if (!cronSecret || !header) return false;
    // Hash first: timingSafeEqual requires equal lengths.
    const digest = (value: string) =>
      createHash("sha256").update(value).digest();
    return timingSafeEqual(digest(header), digest(`Bearer ${cronSecret}`));
  }

  private async verifyQStash(
    request: RawBodyRequest<Request>,
  ): Promise<boolean> {
    const {
      qstashCurrentSigningKey: currentSigningKey,
      qstashNextSigningKey: nextSigningKey,
      callbackBaseUrl,
    } = this.config;
    const signature = request.headers["upstash-signature"];
    if (
      !currentSigningKey ||
      !nextSigningKey ||
      !callbackBaseUrl ||
      typeof signature !== "string" ||
      !request.rawBody
    ) {
      return false;
    }
    try {
      return await new Receiver({ currentSigningKey, nextSigningKey }).verify({
        signature,
        body: request.rawBody.toString("utf8"),
        // From config, not the Host header, which the caller controls.
        url: `${callbackBaseUrl}${request.originalUrl}`,
      });
    } catch {
      return false;
    }
  }
}
