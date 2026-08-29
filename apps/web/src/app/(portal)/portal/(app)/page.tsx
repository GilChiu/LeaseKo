"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { getTenantDashboard } from "@/lib/tenant-api";
import { formatCurrency, formatDate } from "@/lib/format";
import { Card } from "@/components/ui/card";
import type { TenantDashboard } from "@/lib/types";
import { LeaseStatusBadge } from "@/app/(dashboard)/leases/_components/lease-status-badge";
import { PaymentStatusBadge } from "@/app/(dashboard)/payments/_components/payment-status-badge";
import { MaintenanceStatusBadge } from "@/app/(dashboard)/maintenance/_components/maintenance-status-badge";

type PageState =
  | { status: "loading" }
  | { status: "success"; data: TenantDashboard }
  | { status: "error-forbidden" }
  | { status: "error-server" };

export default function PortalDashboardPage() {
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
      const data = await getTenantDashboard(token);
      setState({ status: "success", data });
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
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Your rental at a glance.</p>
      </div>

      {state.status === "loading" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-lg bg-slate-200 animate-pulse" />
          ))}
        </div>
      )}

      {state.status === "error-forbidden" && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-800">
            This area is for tenant accounts. If you were invited, open your
            activation link to finish setting up your portal.
          </p>
        </div>
      )}

      {state.status === "error-server" && (
        <div className="text-center py-16">
          <p className="text-base text-slate-500 mb-6">
            Failed to load your dashboard. Please try again.
          </p>
          <button
            onClick={() => void load()}
            className="inline-flex items-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {state.status === "success" && <DashboardContent data={state.data} />}
    </div>
  );
}

function DashboardContent({ data }: { data: TenantDashboard }) {
  const { currentLease, outstandingBalance, recentPayments, openMaintenanceCount, recentMaintenance } =
    data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card title="Current lease">
          {currentLease ? (
            <div>
              <div className="mb-1">
                <LeaseStatusBadge status={currentLease.status} />
              </div>
              <p className="text-sm text-slate-500">
                {formatDate(currentLease.startDate)} →{" "}
                {formatDate(currentLease.endDate)}
              </p>
              <p className="text-sm text-slate-900 font-medium mt-1">
                {formatCurrency(currentLease.monthlyRent)} / month
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-400">No active lease.</p>
          )}
        </Card>

        <Card title="Outstanding balance">
          <p className="text-3xl font-bold text-slate-900">
            {formatCurrency(outstandingBalance)}
          </p>
          <p className="text-sm text-slate-500 mt-1">Unpaid invoices</p>
        </Card>

        <Card title="Open maintenance">
          <p className="text-3xl font-bold text-slate-900">
            {openMaintenanceCount}
          </p>
          <p className="text-sm text-slate-500 mt-1">Active requests</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Recent payments">
          {recentPayments.length === 0 ? (
            <p className="text-sm text-slate-400">No payments yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {recentPayments.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="text-slate-700">
                    {formatCurrency(p.amount)} · {p.method}
                  </span>
                  <PaymentStatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent maintenance">
          {recentMaintenance.length === 0 ? (
            <p className="text-sm text-slate-400">No requests yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {recentMaintenance.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0 truncate text-slate-700">
                    {m.title}
                  </span>
                  <MaintenanceStatusBadge status={m.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
