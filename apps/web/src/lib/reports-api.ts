import { API_URL } from "./env";

export type ReportKind = "revenue" | "occupancy" | "maintenance" | "invoices";
export type ReportFormat = "csv" | "pdf";

/**
 * Downloads a report file and triggers a browser save. Reports are binary/CSV
 * streams, so this bypasses the JSON-only `apiFetch` and reads the body as a
 * blob. Returns nothing on success; throws on a non-OK response.
 */
export async function downloadReport(
  token: string,
  report: ReportKind,
  format: ReportFormat,
): Promise<void> {
  const response = await fetch(
    `${API_URL}/api/v1/reports/${report}?format=${format}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );

  if (!response.ok) {
    throw new Error(`Failed to download ${report} report (${response.status})`);
  }

  const blob = await response.blob();
  const filename = extractFilename(
    response.headers.get("content-disposition"),
    `${report}-report.${format}`,
  );

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function extractFilename(
  disposition: string | null,
  fallback: string,
): string {
  if (!disposition) return fallback;
  const match = /filename="?([^"]+)"?/.exec(disposition);
  return match?.[1] ?? fallback;
}
