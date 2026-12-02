import { describe, it, expect, beforeEach } from "vitest";
import { useStore } from "./store";
import type { SetupConfig } from "./setup";

const config: SetupConfig = {
  association: { name: "Kassa Test", description: "Association de test", phone: "+243900000000", currency: "CDF" },
  contribution: { amount: 5000, frequency: "Mensuel" },
  financial: { start: "2026-01-01", end: "2026-12-31", opening: 280000 },
};

const year = (over: Record<string, unknown> = {}) => ({
  id: "y1", name: "Exercice 2026", start: "2026-01-01", end: "2026-12-31",
  opening: 280000, status: "open" as const, currency: "CDF", ...over,
});

beforeEach(() => {
  useStore.setState({
    setupStatus: "configured",
    setupConfig: config,
    currency: "CDF",
    fiscalYears: [year()],
    activeYearId: "y1",
    members: [],
    expenses: [],
    contributions: {},
    paymentLog: {},
  });
});

const opened = () => useStore.getState().fiscalYears!.at(-1)!;

describe("carry-over recap stored on the opened year", () => {
  it("keeps the rate and both amounts when the carried balance is converted", () => {
    useStore.getState().createFiscalYear("2027-01-01", "2027-12-31", {
      carryBalance: true, keepMembers: true, amount: 50, frequency: "Mensuel", currency: "USD", rate: 1 / 2800,
    });
    expect(opened().carry).toEqual({ fromYearId: "y1", fromYearName: "Exercice 2026", fromCurrency: "CDF", fromAmount: 280000, rate: 1 / 2800 });
    expect(opened().opening).toBe(100);
  });

  it("keeps the recap without a rate when the currency does not change", () => {
    useStore.getState().createFiscalYear("2027-01-01", "2027-12-31", {
      carryBalance: true, keepMembers: true, amount: 5000, frequency: "Mensuel", currency: "CDF",
    });
    expect(opened().carry).toMatchObject({ fromCurrency: "CDF", fromAmount: 280000 });
    expect(opened().carry?.rate).toBeUndefined();
  });

  it("stores no recap when the opening balance is entered by hand", () => {
    useStore.getState().createFiscalYear("2027-01-01", "2027-12-31", {
      carryBalance: false, opening: 1000, keepMembers: true, amount: 5000, frequency: "Mensuel", currency: "CDF",
    });
    expect(opened().carry).toBeUndefined();
    expect(opened().opening).toBe(1000);
  });
});
