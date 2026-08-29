import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ReportFormat } from '../../application/report.model';

const FORMAT_VALUES: ReportFormat[] = ['csv', 'pdf'];

export class ReportQueryDto {
  @ApiProperty({
    enum: FORMAT_VALUES,
    example: 'csv',
    description: 'Output format',
  })
  @IsIn(FORMAT_VALUES)
  format!: ReportFormat;

  @ApiPropertyOptional({
    default: 6,
    minimum: 1,
    maximum: 24,
    description: 'Months to include (revenue report only)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  months?: number;
}
