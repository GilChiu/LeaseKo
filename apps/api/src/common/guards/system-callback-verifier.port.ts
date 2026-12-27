import type { RawBodyRequest } from "@nestjs/common";
import type { Request } from "express";
import type { SystemCallbackKind } from "../decorators/system-callback.decorator";

export const SYSTEM_CALLBACK_VERIFIER = Symbol("SYSTEM_CALLBACK_VERIFIER");

export interface SystemCallbackVerifier {
  /** True only if the request provably came from the given system caller. */
  verify(
    kind: SystemCallbackKind,
    request: RawBodyRequest<Request>,
  ): Promise<boolean>;
}
