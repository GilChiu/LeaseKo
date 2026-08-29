import { ReportTable } from '../report.model';

export interface SerializedReport {
  buffer: Buffer;
  contentType: string;
  extension: string;
}

/** A serializer turns a format-agnostic ReportTable into downloadable bytes. */
export interface ReportSerializer {
  serialize(table: ReportTable): Promise<SerializedReport>;
}
