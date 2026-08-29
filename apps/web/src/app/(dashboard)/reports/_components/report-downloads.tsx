"use client";

import { useAuth } from "@clerk/nextjs";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  downloadReport,
  type ReportFormat,
  type ReportKind,
} from "@/lib/reports-api";

const REPORTS: Array<{ kind: ReportKind; title: string; description: string }> =
  [
    {
      kind: "revenue",
      title: "Monthly Revenue",
      description: "Billed vs collected per month (last 6 months).",
    },
    {
      kind: "occupancy",
      title: "Occupancy",
      description: "Units, occupied, and vacant per property.",
    },
    {
      kind: "maintenance",
      title: "Maintenance",
      description: "All maintenance requests with status and priority.",
    },
    {
      kind: "invoices",
      title: "Invoices",
      description: "All invoices with status, amount, and due date.",
    },
  ];

const FORMATS: ReportFormat[] = ["csv", "pdf"];

export function ReportDownloads() {
  const { getToken } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload(kind: ReportKind, format: ReportFormat) {
    const key = `${kind}:${format}`;
    setBusy(key);
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        setError("Your session has expired. Please sign in again.");
        return;
      }
      await downloadReport(token, kind, format);
    } catch {
      setError("Failed to generate the report. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {REPORTS.map((report) => (
          <Card key={report.kind} title={report.title}>
            <p className="text-sm text-slate-500 mb-4">{report.description}</p>
            <div className="flex gap-2">
              {FORMATS.map((format) => {
                const key = `${report.kind}:${format}`;
                return (
                  <Button
                    key={format}
                    variant="secondary"
                    size="sm"
                    disabled={busy === key}
                    onClick={() => void handleDownload(report.kind, format)}
                  >
                    {busy === key
                      ? "Preparing…"
                      : `Download ${format.toUpperCase()}`}
                  </Button>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
