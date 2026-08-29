import { Module } from '@nestjs/common';
import { DashboardModule } from '../dashboard/dashboard.module';
import { ReportDataService } from './application/report-data.service';
import { ReportExportService } from './application/report-export.service';
import { CsvReportSerializer } from './application/serializers/csv-report.serializer';
import { PdfReportSerializer } from './application/serializers/pdf-report.serializer';
import { ReportsController } from './presentation/reports.controller';

@Module({
  imports: [DashboardModule],
  controllers: [ReportsController],
  providers: [
    ReportDataService,
    ReportExportService,
    CsvReportSerializer,
    PdfReportSerializer,
  ],
})
export class ReportsModule {}
