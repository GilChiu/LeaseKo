import { IsNotEmpty, IsObject, IsString } from "class-validator";

export class JobCallbackDto {
  @IsString()
  @IsNotEmpty()
  job!: string;

  @IsObject()
  payload!: Record<string, unknown>;
}
