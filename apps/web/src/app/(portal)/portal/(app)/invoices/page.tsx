"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { getTenantInvoices } from "@/lib/tenant-api";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Invoice, InvoiceStatus } from "@/lib/types";
import { InvoiceStatusBadge } from "@/app/(dashboard)/invoices/_components/invoice-status-badge";

type Filter = "ALL" | InvoiceStatus;

type PageState =
  | { status: "loading" }
  | { status: "success"; items: Invoice[]; total: number }
  | { status: "empty" }
  | { status: "error-forbidden" }
  | { status: "error-server" };

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "PAID", label: "Paid" },
  { value: "OVERDUE", label: "Overdue" },
];

export default function PortalInvoicesPage() {
  const { isLoaded, getToken } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<PageState>({ status: "loading" });
  const [filter, setFilter] = useState<Filter>("ALL");

  const load = useCallback(
    async (activeFilter: Filter) => {
      setState({ status: "loading" });
      try {
        const token = await getToken();
        if (!token) {
          router.push("/portal/login");
          return;
        }
        const data = await getTenantInvoices(token, {
          page: 1,
          limit: 50,
          status: activeFilter === "ALL" ? undefined : activeFilter,
        });
        setState(
          data.items.length === 0
            ? { status: "empty" }
            : { status: "success", items: data.items, total: data.total },
        );
      } catch (e) {
        if (e instanceof ApiError) {
          if (e.status === 401) {
            router.push("/portal/login");
            return;
          }
          if (e.status === 403) {
            setState({ status: "error-forbidden" });
            return;
          }
        }
        setState({ status: "error-server" });
      }
    },
    [getToken, router],
  );

  useEffect(() => {
    if (!isLoaded) return;
    void load(filter);
  }, [isLoaded, filter, load]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Invoices</h1>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={
              filter === f.value
                ? "rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white"
                : "rounded-full border border-slate-300 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      {state.status === "loading" && (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-lg bg-slate-200 animate-pulse" />
          ))}
        </div>
      )}

      {state.status === "success" && (
        <div className="flex flex-col gap-3">
          {state.items.map((invoice) => (
            <div
              key={invoice.id}
              className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    {invoice.invoiceNumber}
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    {formatCurrency(invoice.amount)} · due{" "}
                    {formatDate(invoice.dueDate)}
                  </p>
                </div>
                <InvoiceStatusBadge status={invoice.status} />
              </div>
            </div>
          ))}
        </div>
      )}

      {state.status === "empty" && (
        <div className="text-center py-16">
          <p className="text-base text-slate-500">
            {filter === "ALL"
              ? "No invoices yet."
              : `No ${filter.toLowerCase()} invoices.`}
          </p>
        </div>
      )}

      {state.status === "error-forbidden" && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-800">
            This area is for tenant accounts.
          </p>
        </div>
      )}

      {state.status === "error-server" && (
        <div className="text-center py-16">
          <p className="text-base text-slate-500 mb-6">
            Failed to load invoices. Please try again.
          </p>
          <button
            onClick={() => void load(filter)}
            className="inline-flex items-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
