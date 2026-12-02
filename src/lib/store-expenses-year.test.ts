import { describe, it, expect, beforeEach } from "vitest";
import { useStore } from "./store";
import { expenseInYear } from "./fiscal-years";

describe("expenses stay in their fiscal year", () => {
  beforeEach(() => {
    useStore.setState({
      setupConfig: { association: { currency: "CDF" }, contribution: { amount: 10, frequency: "Mensuel" }, financial: { start: "2026-01-01", end: "2026-12-31", opening: 0 } } as never,
      fiscalYears: [], activeYearId: undefined, contributions: {}, members: [],
      expenses: [{ id: "old", date: "2026-05-01", description: "Ancienne", amount: 10 }],
    });
  });
  it("a new fiscal year starts with no expense from the previous one", () => {
    useStore.getState().createFiscalYear("2027-01-01", "2027-12-31", { carryBalance: false, opening: 0, keepMembers: true, amount: 10, frequency: "Mensuel", currency: "CDF" });
    const s = useStore.getState();
    const y = s.fiscalYears.find((x) => x.id === s.activeYearId)!;
    expect(s.expenses.filter((e) => expenseInYear(e, y))).toHaveLength(0);
    expect(s.expenses[0].fiscalYearId).toBe("initial");
  });
});
