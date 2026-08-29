import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class ExecutiveQueryDto {
  @ApiPropertyOptional({
    default: 6,
    minimum: 1,
    maximum: 24,
    description: 'Number of trailing months to include in the trend',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  months: number = 6;
}
