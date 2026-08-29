import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentTenant } from '../../../common/decorators/current-tenant.decorator';
import { RequiresTenant } from '../../../common/decorators/requires-tenant.decorator';
import { ErrorResponseDto } from '../../../shared/dto/error-response.dto';
import { ReportExportService } from '../application/report-export.service';
import { ReportKind } from '../application/report.model';
import { ReportQueryDto } from './dto/report-query.dto';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly exporter: ReportExportService) {}

  @Get('revenue')
  @HttpCode(HttpStatus.OK)
  @RequiresTenant()
  @ApiOperation({ summary: 'Download the monthly revenue report (CSV or PDF)' })
  @ApiQuery({ name: 'format', enum: ['csv', 'pdf'], required: true })
  @ApiQuery({ name: 'months', required: false, type: Number })
  @ApiOkResponse({ description: 'The report file stream.' })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Invalid query.' })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto, description: 'Missing or invalid Bearer token.' })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'No active organization/tenant context.' })
  @ApiInternalServerErrorResponse({ type: ErrorResponseDto, description: 'Unexpected server error.' })
  async revenue(
    @CurrentTenant() tenantId: string,
    @Query() query: ReportQueryDto,
  ): Promise<StreamableFile> {
    return this.stream('revenue', tenantId, query);
  }

  @Get('occupancy')
  @HttpCode(HttpStatus.OK)
  @RequiresTenant()
  @ApiOperation({ summary: 'Download the occupancy report (CSV or PDF)' })
  @ApiQuery({ name: 'format', enum: ['csv', 'pdf'], required: true })
  @ApiOkResponse({ description: 'The report file stream.' })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Invalid query.' })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto, description: 'Missing or invalid Bearer token.' })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'No active organization/tenant context.' })
  @ApiInternalServerErrorResponse({ type: ErrorResponseDto, description: 'Unexpected server error.' })
  async occupancy(
    @CurrentTenant() tenantId: string,
    @Query() query: ReportQueryDto,
  ): Promise<StreamableFile> {
    return this.stream('occupancy', tenantId, query);
  }

  @Get('maintenance')
  @HttpCode(HttpStatus.OK)
  @RequiresTenant()
  @ApiOperation({ summary: 'Download the maintenance report (CSV or PDF)' })
  @ApiQuery({ name: 'format', enum: ['csv', 'pdf'], required: true })
  @ApiOkResponse({ description: 'The report file stream.' })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Invalid query.' })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto, description: 'Missing or invalid Bearer token.' })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'No active organization/tenant context.' })
  @ApiInternalServerErrorResponse({ type: ErrorResponseDto, description: 'Unexpected server error.' })
  async maintenance(
    @CurrentTenant() tenantId: string,
    @Query() query: ReportQueryDto,
  ): Promise<StreamableFile> {
    return this.stream('maintenance', tenantId, query);
  }

  @Get('invoices')
  @HttpCode(HttpStatus.OK)
  @RequiresTenant()
  @ApiOperation({ summary: 'Download the invoice report (CSV or PDF)' })
  @ApiQuery({ name: 'format', enum: ['csv', 'pdf'], required: true })
  @ApiOkResponse({ description: 'The report file stream.' })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'Invalid query.' })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto, description: 'Missing or invalid Bearer token.' })
  @ApiForbiddenResponse({ type: ErrorResponseDto, description: 'No active organization/tenant context.' })
  @ApiInternalServerErrorResponse({ type: ErrorResponseDto, description: 'Unexpected server error.' })
  async invoices(
    @CurrentTenant() tenantId: string,
    @Query() query: ReportQueryDto,
  ): Promise<StreamableFile> {
    return this.stream('invoices', tenantId, query);
  }

  private async stream(
    kind: ReportKind,
    tenantId: string,
    query: ReportQueryDto,
  ): Promise<StreamableFile> {
    const { buffer, contentType, filename } = await this.exporter.export(
      kind,
      query.format,
      tenantId,
      { months: query.months },
    );
    return new StreamableFile(buffer, {
      type: contentType,
      disposition: `attachment; filename="${filename}"`,
    });
  }
}
