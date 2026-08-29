import { PdfReportSerializer } from './pdf-report.serializer';
import { ReportTable } from '../report.model';

describe('PdfReportSerializer', () => {
  const serializer = new PdfReportSerializer();

  const table: ReportTable = {
    title: 'Revenue Report',
    columns: ['Month', 'Billed', 'Collected'],
    rows: [
      ['2026-06', 125000, 98000],
      ['2026-07', 130000, 100000],
    ],
    generatedAt: new Date('2026-07-16'),
  };

  it('produces a non-empty PDF buffer (starts with %PDF)', async () => {
    const { buffer, contentType, extension } = await serializer.serialize(table);
    expect(contentType).toBe('application/pdf');
    expect(extension).toBe('pdf');
    expect(buffer.length).toBeGreaterThan(0);
    expect(buffer.subarray(0, 4).toString('latin1')).toBe('%PDF');
  });

  it('handles an empty row set without throwing', async () => {
    const { buffer } = await serializer.serialize({ ...table, rows: [] });
    expect(buffer.subarray(0, 4).toString('latin1')).toBe('%PDF');
  });
});
