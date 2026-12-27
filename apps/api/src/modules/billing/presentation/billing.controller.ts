import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { CurrentTenant } from "../../../common/decorators/current-tenant.decorator";
import { RequiresOrgRole } from "../../../common/decorators/requires-org-role.decorator";
import { ErrorResponseDto } from "../../../shared/dto/error-response.dto";
import { CreateCheckoutSessionUseCase } from "../application/use-cases/create-checkout-session.use-case";
import { CheckoutSessionResponseDto } from "./dto/checkout-session-response.dto";
import { CreateCheckoutSessionDto } from "./dto/create-checkout-session.dto";

/**
 * BillingController — thin HTTP adapter for subscription purchase.
 *
 * Architecture rules (NON-NEGOTIABLE per constitution):
 * - MUST NOT use PrismaService or the Stripe SDK.
 * - MUST NOT read tenantId from request body/query/header.
 * - MUST NOT contain business logic — delegates entirely to use cases.
 *
 * Authorization: checkout is OWNER-only. It commits the organization to a
 * recurring charge, so it is deliberately stricter than the OWNER+ADMIN rule
 * used for member administration.
 */
@ApiTags("Billing")
@ApiBearerAuth()
@Controller("billing")
export class BillingController {
  constructor(
    private readonly createCheckoutSession: CreateCheckoutSessionUseCase,
  ) {}

  @Post("checkout")
  @HttpCode(HttpStatus.CREATED)
  @RequiresOrgRole("OWNER")
  @ApiOperation({
    summary: "Start a Stripe Checkout session for a subscription plan",
    description:
      "Returns a hosted Stripe Checkout URL. No local subscription record is " +
      "created here — the subscription is stored once Stripe confirms payment " +
      "via the checkout.session.completed webhook.",
  })
  @ApiCreatedResponse({
    description: "The Checkout session was created.",
    type: CheckoutSessionResponseDto,
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: "Invalid or non-purchasable plan tier.",
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: "Missing or invalid Bearer token.",
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: "Caller is not the owner of the organization.",
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: "The active workspace has no organization record.",
  })
  @ApiInternalServerErrorResponse({
    type: ErrorResponseDto,
    description: "Unexpected server error.",
  })
  async checkout(
    @CurrentTenant() tenantId: string,
    @Body() dto: CreateCheckoutSessionDto,
  ): Promise<CheckoutSessionResponseDto> {
    const session = await this.createCheckoutSession.execute({
      tenantId,
      planTier: dto.planTier,
    });
    return CheckoutSessionResponseDto.fromDomain(session);
  }
}
