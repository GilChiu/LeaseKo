import { SetMetadata } from "@nestjs/common";

export const SYSTEM_CALLBACK_KEY = "systemCallback";

/** Which machine caller a route accepts. */
export type SystemCallbackKind = "qstash" | "cron";

/**
 * Marks a route as callable only by our own infrastructure, never by a user.
 * ClerkJwtGuard verifies the caller's signature/secret instead of a Clerk JWT.
 */
export const SystemCallback = (kind: SystemCallbackKind) =>
  SetMetadata(SYSTEM_CALLBACK_KEY, kind);
