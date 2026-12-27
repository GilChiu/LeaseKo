import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  RawBodyRequest,
  Req,
} from "@nestjs/common";
import { ApiExcludeEndpoint } from "@nestjs/swagger";
import type { Request } from "express";
import { Public } from "../../../common/decorators/public.decorator";
import { ReceiveStripeWebhookUseCase } from "../application/use-cases/receive-stripe-webhook.use-case";

/**
 * BillingWebhookController — receives Stripe subscription lifecycle events.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT use PrismaService or the Stripe SDK.
 * - MUST NOT contain business logic — delegates entirely to the use case.
 *
 * @Public() because the caller is Stripe, not a Clerk-authenticated user;
 * authenticity comes from the Stripe-Signature header instead, verified against
 * the RAW body (req.rawBody, enabled by `rawBody: true` in main.ts) — the parsed
 * JSON cannot reproduce the signed bytes.
 *
 * Always answers 200 once the signature is valid. Anything we choose not to act
 * on is acknowledged rather than errored, because Stripe retries non-2xx
 * responses and would otherwise redeliver an ignorable event indefinitely.
 */
@Controller("billing")
export class BillingWebhookController {
  constructor(
    private readonly receiveStripeWebhook: ReceiveStripeWebhookUseCase,
  ) {}

  @Post("webhook")
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  async webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers("stripe-signature") signature: string,
  ): Promise<{ received: true }> {
    await this.receiveStripeWebhook.execute(request.rawBody, signature);
    return { received: true };
  }
}
