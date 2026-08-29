"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import { getExecutive } from "@/lib/dashboard-api";
import { formatCurrency } from "@/lib/format";
import type { ExecutiveDashboard } from "@/lib/types";

type State =
  | { status: "loading" }
  | { status: "success"; data: ExecutiveDashboard }
  | { status: "error" };

const MAINTENANCE_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];

export function ExecutiveAnalytics() {
  const { isLoaded, getToken } = useAuth();
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const token = await getToken();
      if (!token) {
        setState({ status: "error" });
        return;
      }
      const data = await getExecutive(token, { months: 6 });
      setState({ status: "success", data });
    } catch {
      setState({ status: "error" });
    }
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    void load();
  }, [isLoaded, load]);

  if (state.status === "loading") {
    return <div className="h-72 rounded-lg bg-slate-200 animate-pulse" />;
  }
  if (state.status === "error") {
    return null; // supplementary section; stay silent on failure
  }

  const { trends, maintenance, paymentsByMethod } = state.data;
  const chartData = trends.map((t) => ({
    label: `${t.year}-${String(t.month).padStart(2, "0")}`,
    billed: t.billed,
    collected: t.collected,
    occupancy: t.occupancyPercentage,
  }));

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-slate-900">Owner analytics</h2>

      <Card title="Revenue & occupancy trend (last 6 months)">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 12 }} width={80} />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 12 }}
                domain={[0, 100]}
                unit="%"
              />
              <Tooltip />
              <Legend />
              <Bar yAxisId="left" dataKey="billed" name="Billed" fill="#94a3b8" />
              <Bar
                yAxisId="left"
                dataKey="collected"
                name="Collected"
                fill="#16a34a"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="occupancy"
                name="Occupancy %"
                stroke="#2563eb"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Maintenance by status">
          <ul className="flex flex-col gap-2 text-sm">
            {MAINTENANCE_STATUSES.map((status) => (
              <li key={status} className="flex justify-between">
                <span className="text-slate-600">
                  {status.replace("_", " ")}
                </span>
                <span className="font-medium text-slate-900">
                  {maintenance.byStatus[status] ?? 0}
                </span>
              </li>
            ))}
            <li className="flex justify-between border-t border-slate-200 pt-2">
              <span className="text-slate-600">Active</span>
              <span className="font-medium text-slate-900">
                {maintenance.totalActive}
              </span>
            </li>
          </ul>
        </Card>

        <Card title="Payments by method (this month)">
          {paymentsByMethod.length === 0 ? (
            <p className="text-sm text-slate-400">No payments this month.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {paymentsByMethod.map((p) => (
                <li key={p.method} className="flex justify-between">
                  <span className="text-slate-600">{p.method}</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(p.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
