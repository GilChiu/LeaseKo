import { Injectable } from '@nestjs/common';
import { ReportDataService } from './report-data.service';
import { CsvReportSerializer } from './serializers/csv-report.serializer';
import { PdfReportSerializer } from './serializers/pdf-report.serializer';
import { ReportFormat, ReportKind } from './report.model';

export interface ExportedReport {
  buffer: Buffer;
  contentType: string;
  filename: string;
}

/**
 * ReportExportService — builds a report's data then serializes it in the
 * requested format, producing download-ready bytes + a filename.
 */
@Injectable()
export class ReportExportService {
  constructor(
    private readonly data: ReportDataService,
    private readonly csv: CsvReportSerializer,
    private readonly pdf: PdfReportSerializer,
  ) {}

  async export(
    kind: ReportKind,
    format: ReportFormat,
    tenantId: string,
    opts: { months?: number } = {},
  ): Promise<ExportedReport> {
    const table = await this.data.build(kind, tenantId, opts);
    const serializer = format === 'pdf' ? this.pdf : this.csv;
    const { buffer, contentType, extension } =
      await serializer.serialize(table);
    const date = new Date().toISOString().slice(0, 10);
    return {
      buffer,
      contentType,
      filename: `${kind}-report-${date}.${extension}`,
    };
  }
}
