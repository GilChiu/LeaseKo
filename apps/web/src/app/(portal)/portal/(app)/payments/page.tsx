"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { getTenantPayments } from "@/lib/tenant-api";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { PaymentStatusBadge } from "@/app/(dashboard)/payments/_components/payment-status-badge";

type PageState =
  | { status: "loading" }
  | { status: "success"; items: Payment[]; total: number }
  | { status: "empty" }
  | { status: "error-forbidden" }
  | { status: "error-server" };

export default function PortalPaymentsPage() {
  const { isLoaded, getToken } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<PageState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const token = await getToken();
      if (!token) {
        router.push("/portal/login");
        return;
      }
      const data = await getTenantPayments(token, { page: 1, limit: 50 });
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
  }, [getToken, router]);

  useEffect(() => {
    if (!isLoaded) return;
    void load();
  }, [isLoaded, load]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Payment History</h1>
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
          {state.items.map((payment) => (
            <div
              key={payment.id}
              className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    {formatCurrency(payment.amount)} · {payment.method}
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    {formatDate(payment.recordedAt)}
                  </p>
                </div>
                <PaymentStatusBadge status={payment.status} />
              </div>
            </div>
          ))}
        </div>
      )}

      {state.status === "empty" && (
        <div className="text-center py-16">
          <p className="text-base text-slate-500">No payments recorded yet.</p>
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
            Failed to load payments. Please try again.
          </p>
          <button
            onClick={() => void load()}
            className="inline-flex items-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
