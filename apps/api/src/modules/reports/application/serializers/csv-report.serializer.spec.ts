import { CsvReportSerializer } from './csv-report.serializer';
import { ReportTable } from '../report.model';

describe('CsvReportSerializer', () => {
  const serializer = new CsvReportSerializer();

  const table: ReportTable = {
    title: 'Test',
    columns: ['Name', 'Amount', 'Note'],
    rows: [
      ['Alice', 1000, 'ok'],
      ['B, Inc', 2000, 'has "quote"'],
      ['multi\nline', 3000, 'plain'],
    ],
    generatedAt: new Date('2026-07-16'),
  };

  it('serializes header + rows as CSV', async () => {
    const { buffer, contentType, extension } = await serializer.serialize(table);
    expect(contentType).toBe('text/csv');
    expect(extension).toBe('csv');
    const text = buffer.toString('utf8');
    const lines = text.split('\r\n');
    expect(lines[0]).toBe('Name,Amount,Note');
    expect(lines[1]).toBe('Alice,1000,ok');
  });

  it('escapes commas, quotes, and newlines per RFC 4180', async () => {
    const { buffer } = await serializer.serialize(table);
    const text = buffer.toString('utf8');
    expect(text).toContain('"B, Inc"');
    expect(text).toContain('"has ""quote"""');
    expect(text).toContain('"multi\nline"');
  });
});
