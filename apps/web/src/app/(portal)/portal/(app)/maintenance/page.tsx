"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { getTenantDashboard } from "@/lib/tenant-api";
import { formatDate } from "@/lib/format";
import type { MaintenanceRequest } from "@/lib/types";
import { MaintenanceStatusBadge } from "@/app/(dashboard)/maintenance/_components/maintenance-status-badge";
import { MaintenancePriorityBadge } from "@/app/(dashboard)/maintenance/_components/maintenance-priority-badge";
import { SubmitMaintenanceForm } from "./_components/submit-maintenance-form";

type PageState =
  | { status: "loading" }
  | { status: "success"; items: MaintenanceRequest[] }
  | { status: "error-forbidden" }
  | { status: "error-server" };

export default function PortalMaintenancePage() {
  const { isLoaded, getToken } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<PageState>({ status: "loading" });
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const token = await getToken();
      if (!token) {
        router.push("/portal/login");
        return;
      }
      const dashboard = await getTenantDashboard(token);
      setState({ status: "success", items: dashboard.recentMaintenance });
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
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Maintenance</h1>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 transition-colors"
          >
            New request
          </button>
        )}
      </div>

      {showForm && (
        <div className="mb-6">
          <SubmitMaintenanceForm
            onSubmitted={() => {
              setShowForm(false);
              void load();
            }}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {state.status === "loading" && (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-lg bg-slate-200 animate-pulse" />
          ))}
        </div>
      )}

      {state.status === "success" &&
        (state.items.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-base text-slate-500">
              No maintenance requests yet.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {state.items.map((request) => (
              <div
                key={request.id}
                className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {request.title}
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      Submitted {formatDate(request.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <MaintenancePriorityBadge priority={request.priority} />
                    <MaintenanceStatusBadge status={request.status} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}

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
            Failed to load maintenance requests. Please try again.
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
