import { cellStatus } from "./contributions";
import { Period, sliceKeys } from "./periods";

export function memberContributionHistory(periods: Period[], amounts: Record<string, number>, from: string, to: string, expectedFor: (key: string) => number) {
  const keys = new Set(sliceKeys(periods.map(period => period.key), from, to));
  const rows = periods.filter(period => keys.has(period.key)).map(period => {
    const amount = amounts[period.key] ?? 0;
    return { ...period, amount, status: cellStatus(amount, expectedFor(period.key)) };
  });
  return { rows, total: rows.reduce((sum, row) => sum + row.amount, 0) };
}