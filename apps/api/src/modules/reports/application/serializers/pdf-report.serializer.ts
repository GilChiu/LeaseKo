import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { ReportTable } from '../report.model';
import { ReportSerializer, SerializedReport } from './report-serializer';

/**
 * PdfReportSerializer — renders a ReportTable as a simple paginated table using
 * pdfkit. Text is drawn in fixed-width columns; long cells are clipped by the
 * column width. No external fonts (default Helvetica).
 */
@Injectable()
export class PdfReportSerializer implements ReportSerializer {
  serialize(table: ReportTable): Promise<SerializedReport> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () =>
        resolve({
          buffer: Buffer.concat(chunks),
          contentType: 'application/pdf',
          extension: 'pdf',
        }),
      );
      doc.on('error', reject);

      const left = doc.page.margins.left;
      const usableWidth =
        doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const colWidth = usableWidth / Math.max(table.columns.length, 1);
      const bottom = doc.page.height - doc.page.margins.bottom;
      const rowHeight = 18;

      doc.fontSize(16).text(table.title, { align: 'left' });
      doc
        .fontSize(9)
        .fillColor('#666666')
        .text(`Generated ${table.generatedAt.toISOString().slice(0, 10)}`);
      doc.moveDown(0.5);
      doc.fillColor('#000000');

      const drawRow = (cells: string[], y: number, bold: boolean): void => {
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
        cells.forEach((cell, i) => {
          doc.text(cell, left + i * colWidth, y, {
            width: colWidth - 4,
            height: rowHeight,
            ellipsis: true,
          });
        });
      };

      let y = doc.y + 4;
      drawRow(table.columns, y, true);
      y += rowHeight;

      for (const row of table.rows) {
        if (y + rowHeight > bottom) {
          doc.addPage();
          y = doc.page.margins.top;
          drawRow(table.columns, y, true);
          y += rowHeight;
        }
        drawRow(
          row.map((c) => String(c)),
          y,
          false,
        );
        y += rowHeight;
      }

      doc.end();
    });
  }
}
