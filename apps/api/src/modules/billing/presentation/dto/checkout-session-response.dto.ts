import { ApiProperty } from "@nestjs/swagger";
import { CreatedCheckoutSession } from "../../application/gateways/payment-gateway.gateway";

export class CheckoutSessionResponseDto {
  @ApiProperty({ example: "cs_test_a1b2c3" })
  id!: string;

  @ApiProperty({
    example: "https://checkout.stripe.com/c/pay/cs_test_a1b2c3",
    description: "Redirect the browser here to complete payment.",
  })
  url!: string;

  static fromDomain(
    session: CreatedCheckoutSession,
  ): CheckoutSessionResponseDto {
    const dto = new CheckoutSessionResponseDto();
    dto.id = session.id;
    dto.url = session.url;
    return dto;
  }
}
