import { ReportDownloads } from "./_components/report-downloads";

export default function ReportsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
        <p className="text-sm text-slate-500 mt-1">
          Download workspace reports as CSV or PDF.
        </p>
      </div>
      <ReportDownloads />
    </div>
  );
}
