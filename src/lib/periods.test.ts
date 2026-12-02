import { describe, it, expect } from "vitest";
import { generatePeriods, periodKeyForDate } from "./periods";

describe("generatePeriods", () => {
  it("monthly covers each month of the financial year", () => {
    expect(generatePeriods("Mensuel", "2026-01-15", "2026-12-31").map((p) => p.key)).toHaveLength(12);
  });
  it("weekly splits the year in 7-day periods", () => {
    const p = generatePeriods("Hebdomadaire", "2026-01-01", "2026-01-31");
    expect(p).toHaveLength(5);
    expect(p[1].start).toBe("2026-01-08");
    expect(p[4].end).toBe("2026-01-31");
  });
  it("daily has one period per day", () => {
    expect(generatePeriods("Journalier", "2026-02-01", "2026-02-28")).toHaveLength(28);
  });
  it("labels periods per frequency naming rules", () => {
    expect(generatePeriods("Mensuel", "2026-01-01", "2026-01-31")[0].long).toBe("Janvier 2026");
    expect(generatePeriods("Hebdomadaire", "2026-01-05", "2026-01-11")[0].long).toBe("Semaine 02 2026");
    expect(generatePeriods("Journalier", "2026-01-12", "2026-01-12")[0].long).toBe("Lundi 12/01/2026");
  });
  it("maps a date to its period", () => {
    const p = generatePeriods("Hebdomadaire", "2026-01-01", "2026-01-31");
    expect(periodKeyForDate(p, "2026-01-10")).toBe("2026-01-08");
    expect(periodKeyForDate(p, "2026-03-01")).toBeUndefined();
  });
});
