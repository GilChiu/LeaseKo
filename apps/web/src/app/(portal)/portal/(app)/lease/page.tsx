"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { getTenantLease } from "@/lib/tenant-api";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Lease } from "@/lib/types";
import { LeaseStatusBadge } from "@/app/(dashboard)/leases/_components/lease-status-badge";

type PageState =
  | { status: "loading" }
  | { status: "success"; lease: Lease }
  | { status: "empty" }
  | { status: "error-forbidden" }
  | { status: "error-server" };

export default function PortalLeasePage() {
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
      const lease = await getTenantLease(token);
      setState({ status: "success", lease });
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 401) {
          router.push("/portal/login");
          return;
        }
        if (e.status === 404) {
          setState({ status: "empty" });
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
        <h1 className="text-2xl font-bold text-slate-900">My Lease</h1>
      </div>

      {state.status === "loading" && (
        <div className="h-40 rounded-lg bg-slate-200 animate-pulse" />
      )}

      {state.status === "empty" && (
        <div className="text-center py-16">
          <p className="text-base text-slate-500">
            You don&apos;t have an active lease right now.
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
            Failed to load your lease. Please try again.
          </p>
          <button
            onClick={() => void load()}
            className="inline-flex items-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {state.status === "success" && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 max-w-2xl">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-900">
              {formatDate(state.lease.startDate)} →{" "}
              {formatDate(state.lease.endDate)}
            </h2>
            <LeaseStatusBadge status={state.lease.status} />
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-slate-500">Monthly rent</dt>
              <dd className="font-medium text-slate-900">
                {formatCurrency(state.lease.monthlyRent)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Deposit</dt>
              <dd className="font-medium text-slate-900">
                {state.lease.depositAmount !== null
                  ? formatCurrency(state.lease.depositAmount)
                  : "—"}
              </dd>
            </div>
            {state.lease.notes && (
              <div className="col-span-2">
                <dt className="text-slate-500">Notes</dt>
                <dd className="text-slate-700 whitespace-pre-wrap">
                  {state.lease.notes}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
