import { Injectable } from '@nestjs/common';
import { ReportTable } from '../report.model';
import { ReportSerializer, SerializedReport } from './report-serializer';

/**
 * CsvReportSerializer — hand-rolled RFC 4180 CSV (no dependency). A field is
 * quoted when it contains a comma, quote, or newline; embedded quotes doubled.
 */
@Injectable()
export class CsvReportSerializer implements ReportSerializer {
  serialize(table: ReportTable): Promise<SerializedReport> {
    const lines = [
      table.columns.map((c) => this.escape(c)).join(','),
      ...table.rows.map((row) =>
        row.map((cell) => this.escape(String(cell))).join(','),
      ),
    ];
    const buffer = Buffer.from(lines.join('\r\n'), 'utf8');
    return Promise.resolve({
      buffer,
      contentType: 'text/csv',
      extension: 'csv',
    });
  }

  private escape(value: string): string {
    if (/[",\r\n]/.test(value)) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }
}
