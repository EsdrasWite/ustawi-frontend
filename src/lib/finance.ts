import { useMemo } from "react";
import { useStore, useYearMembers, useYearExpenses, MONTH_RANGE_START, lastDayOfMonthKey } from "./store";
import { useAppSettings, lastDayOfMonth } from "./app-settings";
import { generatePeriods, periodKeyForDate, Period } from "./periods";
import { unpaidMemberRows } from "./unpaid-members";

/** Periods of the configured financial year, following the contribution frequency. */
export function usePeriods(): Period[] {
  const { frequency, fyStart, fyEnd, fyStartDate, fyEndDate } = useAppSettings();
  const status = useStore((s) => s.setupStatus);
  const legacyEnd = useStore((s) => s.monthRangeEnd) || "2026-12";
  return useMemo(() => {
    if (status !== "configured") return generatePeriods("Mensuel", `${MONTH_RANGE_START}-01`, lastDayOfMonthKey(legacyEnd));
    return generatePeriods(frequency, fyStartDate ?? `${fyStart}-01`, fyEndDate ?? lastDayOfMonth(fyEnd));
  }, [status, legacyEnd, frequency, fyStart, fyEnd, fyStartDate, fyEndDate]);
}

export function useMonths() {
  return usePeriods().map((p) => p.key);
}

export function useFinancials() {
  const members = useYearMembers();
  const contributions = useStore((s) => s.contributions);
  const allExpenses = useYearExpenses();
  const expenses = allExpenses.filter((e) => !e.cancelled);
  const periods = usePeriods();
  const months = periods.map((p) => p.key);
  const setupStatus = useStore((s) => s.setupStatus);
  const openingRaw = useStore((s) => s.setupConfig?.financial.opening);
  const opening = setupStatus === "configured" ? Number(openingRaw) || 0 : 0;

  // Total per member, restricted to the active year's periods
  const totalByMember: Record<string, number> = {};
  members.forEach((m) => {
    const ctx = contributions[m.id] || {};
    totalByMember[m.id] = months.reduce((a, mk) => a + (ctx[mk] || 0), 0);
  });

  // Total per month (contributions)
  const contribByMonth: Record<string, number> = {};
  months.forEach((mk) => {
    let sum = 0;
    members.forEach((m) => {
      sum += contributions[m.id]?.[mk] || 0;
    });
    contribByMonth[mk] = sum;
  });

  // Expenses per month
  const expenseByMonth: Record<string, number> = {};
  months.forEach((mk) => (expenseByMonth[mk] = 0));
  expenses.forEach((e) => {
    const mk = periodKeyForDate(periods, e.date);
    if (mk) expenseByMonth[mk] += e.amount;
  });

  const totalContrib = Object.values(totalByMember).reduce((a, b) => a + b, 0);
  const totalExpenses = expenses.reduce((a, b) => a + b.amount, 0);
  const balance = opening + totalContrib - totalExpenses;

  // Cumulative synthesis
  let cumContrib = 0;
  let cumExp = 0;
  const synthesis = periods.map(({ key: mk, short, long }) => {
    const c = contribByMonth[mk] || 0;
    const e = expenseByMonth[mk] || 0;
    cumContrib += c;
    cumExp += e;
    return {
      monthKey: mk,
      short,
      long,
      contrib: c,
      cumContrib,
      expense: e,
      cumExpense: cumExp,
      balance: opening + cumContrib - cumExp,
    };
  });

  // Ranking with tie handling (dense rank)
  const sorted = [...members]
    .map((m) => ({ ...m, total: totalByMember[m.id] || 0 }))
    .sort((a, b) => b.total - a.total);
  let lastTotal = Infinity;
  let rank = 0;
  const ranking = sorted.map((m, idx) => {
    if (m.total < lastTotal) {
      rank = idx + 1;
      lastTotal = m.total;
    }
    return { ...m, rank };
  });

  return {
    months,
    totalByMember,
    contribByMonth,
    expenseByMonth,
    totalContrib,
    totalExpenses,
    balance,
    opening,
    synthesis,
    ranking,
  };
}

export function useCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function useAlerts() {
  const members = useYearMembers();
  const contributions = useStore((s) => s.contributions);
  const periods = usePeriods();
  const months = periods.map((p) => p.key);
  const fin = useFinancials();
  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = periodKeyForDate(periods, today) ?? "";

  // Use the closest month in the range if current isn't included
  const referenceMonth = months.includes(currentMonth)
    ? currentMonth
    : months[months.length - 1];

  // Périodes déjà échues : le retard cumulé ne doit pas compter les échéances futures.
  const elapsedKeys = months.filter((k) => k <= referenceMonth);
  const unpaidRows = unpaidMemberRows(members, contributions, elapsedKeys, referenceMonth);
  const unpaidThisMonth = unpaidRows
    .map((r) => members.find((m) => m.id === r.id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const expensesOverContrib = fin.totalExpenses > fin.totalContrib;

  const incompleteMonths = months.filter((mk) => {
    const activeMembers = members.filter((m) => m.active);
    if (activeMembers.length === 0) return false;
    const paidCount = activeMembers.filter((m) => (contributions[m.id]?.[mk] || 0) > 0).length;
    // Only consider past or current months
    if (mk > referenceMonth) return false;
    return paidCount < activeMembers.length && paidCount > 0;
  });

  const referenceLabel = periods.find((p) => p.key === referenceMonth)?.long ?? "";
  return { unpaidThisMonth, unpaidRows, expensesOverContrib, incompleteMonths, referenceMonth, referenceLabel };
}
