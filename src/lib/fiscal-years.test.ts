import { describe, it, expect } from "vitest";
import { closingBalance, newYearError, keyInYear, prefixedYearName, yearTotals } from "./fiscal-years";

describe("fiscal years", () => {
  it("closing balance = opening + contributions − active expenses in the year", () => {
    const c = { m1: { "2026-01": 100, "2027-01": 999 }, m2: { "2026-06": 50 } };
    const e = [{ id: "a", date: "2026-03-01", description: "", amount: 30 }, { id: "b", date: "2026-04-01", description: "", amount: 20, cancelled: true }];
    expect(closingBalance({ start: "2026-01-01", end: "2026-12-31", opening: 1000 }, c, e)).toBe(1120);
  });
  it("rejects a new year overlapping the previous one", () => {
    const y = [{ id: "1", name: "", start: "2026-01-01", end: "2026-12-31", opening: 0, status: "open" as const }];
    expect(newYearError(y, "2025-06-01", "2027-12-31", new Date("2026-11-19"))).toBeTruthy();
    expect(newYearError(y, "2028-01-01", "2027-12-31", new Date("2026-11-19"))).toBeTruthy();
    expect(newYearError(y, "2026-03-01", "2027-12-31", new Date("2026-11-19"))).toBeUndefined();
    expect(newYearError(y, "2027-01-01", "2027-12-31")).toBeUndefined();
  });
  it("rejects a year whose end date precedes its start date", () => {
    expect(newYearError([], "2027-12-31", "2027-01-01")).toBeTruthy();
    expect(newYearError([], "2027-01-01", "2027-01-01")).toBeTruthy();
  });
  it("matches daily keys by date", () => { expect(keyInYear("2027-01-02", "2026-01-01", "2026-12-31")).toBe(false); });
});

import { isYearMember, expenseInYear } from "./fiscal-years";
import { newYearOpening, rolloverMembers, isActiveYearArchived } from "./fiscal-years";
describe("new fiscal year options", () => {
  it("carries the final balance when asked", () => expect(newYearOpening(5000, { carryBalance: true })).toBe(5000));
  it("uses the chosen opening when not carried", () => expect(newYearOpening(5000, { carryBalance: false, opening: 0 })).toBe(0));
  it("new year starts without members when none is carried over", () => {
    const out = rolloverMembers([{ id: "a", name: "A", active: true } as never], ["y1"], "y1", "y2", false);
    expect(isYearMember(out[0], "y2")).toBe(false);
    expect(isYearMember(out[0], "y1")).toBe(true);
  });
  it("all previous members join the new year when carried over", () => {
    const out = rolloverMembers([{ id: "a", name: "A", active: true, fiscalYearIds: ["y1"] } as never], ["y1"], "y1", "y2", true);
    expect(isYearMember(out[0], "y2")).toBe(true);
  });
  it("expenses are scoped to their fiscal year", () => {
    const y = { id: "y2", start: "2027-01-01", end: "2027-12-31" };
    expect(expenseInYear({ date: "2027-03-01", fiscalYearId: "y1" }, y)).toBe(false);
    expect(expenseInYear({ date: "2027-03-01" }, y)).toBe(true);
  });
  it("archived active year is read-only", () => expect(isActiveYearArchived({ activeYearId: "1", fiscalYears: [{ id: "1", status: "archived" } as never] })).toBe(true));
});

import { yearCurrency } from "./fiscal-years";
describe("fiscal year currency", () => {
  it("uses the currency chosen for the year", () => expect(yearCurrency({ currency: "USD" }, "CDF")).toBe("USD"));
  it("legacy years fall back to the association currency", () => expect(yearCurrency({}, "CDF")).toBe("CDF"));
});

describe("carried balance conversion", () => {
  it("converts the carried balance with the entered rate", () => expect(newYearOpening(280000, { carryBalance: true, rate: 1 / 2800 })).toBe(100));
  it("keeps the balance unchanged without rate", () => expect(newYearOpening(5000, { carryBalance: true })).toBe(5000));
});

import { carryRecap, formatCarryRate } from "./fiscal-years";
describe("carried balance recap", () => {
  it("recaps a converted carry-over with source amount, resulting amount and rate", () => {
    const y = { opening: 100, currency: "USD", carry: { fromYearName: "Exercice 2026", fromCurrency: "CDF", fromAmount: 280000, rate: 1 / 2800 } };
    expect(carryRecap(y, "CDF")).toEqual({
      fromYearName: "Exercice 2026", fromCurrency: "CDF", fromAmount: 280000,
      toCurrency: "USD", toAmount: 100, rate: 1 / 2800, converted: true,
    });
  });
  it("recaps a same-currency carry-over without a rate", () => {
    const r = carryRecap({ opening: 5000, currency: "CDF", carry: { fromYearName: "Exercice 2026", fromCurrency: "CDF", fromAmount: 5000 } }, "CDF");
    expect(r).toMatchObject({ toAmount: 5000, converted: false, rate: undefined });
  });
  it("has no recap for a year that started from a chosen opening", () => expect(carryRecap({ opening: 0, currency: "CDF" }, "CDF")).toBeNull());
  it("falls back to the association currency for legacy years", () =>
    expect(carryRecap({ opening: 10, carry: { fromYearName: "X", fromCurrency: "CDF", fromAmount: 10 } }, "USD")?.toCurrency).toBe("USD"));
  it("formats the rate in French decimal notation", () => expect(formatCarryRate(0.00036, "CDF", "USD")).toBe("1 CDF = 0,00036 USD"));
});

describe("prefixedYearName", () => { it("prefixes with current year", () => { expect(prefixedYearName(" Kin ", new Date("2026-11-19"))).toBe("Exercice 2026 Kin"); expect(prefixedYearName("", new Date("2026-11-19"))).toBe("Exercice 2026"); }); });

describe("yearTotals", () => { it("sums contributions, expenses and balance", () => {
  const t = yearTotals({ id: "y", start: "2026-01-01", end: "2026-12-31", opening: 100 }, { m: { "2026-01": 50, "2025-12": 999 } }, [{ amount: 30, date: "2026-02-01" }, { amount: 10, date: "2026-03-01", cancelled: true }] as never);
  expect(t).toEqual({ opening: 100, contributions: 50, expenses: 30, balance: 120 });
}); });
