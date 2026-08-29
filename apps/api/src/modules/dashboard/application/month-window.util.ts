import { RevenueWindow } from './types/dashboard-repository.types';

/**
 * Half-open UTC month window [start, end) for a 1-based month.
 * Shared by revenue metrics, the executive dashboard, and reports so every
 * time-window aggregation uses identical, timezone-stable boundaries.
 */
export function monthWindow(year: number, month: number): RevenueWindow {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
}

/**
 * The last `n` calendar months (inclusive of the current UTC month), oldest
 * first. Each entry is a 1-based { year, month }.
 */
export function lastNMonths(n: number): Array<{ year: number; month: number }> {
  const now = new Date();
  const baseYear = now.getUTCFullYear();
  const baseMonth = now.getUTCMonth(); // 0-based
  const months: Array<{ year: number; month: number }> = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(baseYear, baseMonth - i, 1));
    months.push({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 });
  }
  return months;
}
