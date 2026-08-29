/** Report output format. */
export type ReportFormat = 'csv' | 'pdf';

/** The four owner-facing report kinds. */
export type ReportKind = 'revenue' | 'occupancy' | 'maintenance' | 'invoices';

/**
 * A format-agnostic tabular report. Serializers turn this into CSV or PDF bytes,
 * so report data builders never care about the output format.
 */
export interface ReportTable {
  title: string;
  columns: string[];
  rows: (string | number)[][];
  generatedAt: Date;
}
