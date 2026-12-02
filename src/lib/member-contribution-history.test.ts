import { describe, it, expect } from "vitest";
import { generatePeriods } from "./periods";
import { memberContributionHistory } from "./member-contribution-history";

describe("member contribution history", () => {
  const periods = generatePeriods("Mensuel", "2026-01-01", "2026-04-30");
  it("includes paid, unpaid and partial months within the selected range", () => {
    const result = memberContributionHistory(periods, { "2026-01": 900, "2026-02": 100, "2026-04": 25 }, "2026-02", "2026-04", () => 100);
    expect(result.rows.map(row => row.status)).toEqual(["paid", "empty", "partial"]);
    expect(result.total).toBe(125);
  });
  it("accepts reversed dates and treats excess payments as overpaid", () => {
    const result = memberContributionHistory(periods, { "2026-02": 150 }, "2026-03", "2026-02", () => 100);
    expect(result.rows.map(row => row.key)).toEqual(["2026-02", "2026-03"]);
    expect(result.rows[0].status).toBe("over");
    expect(result.total).toBe(150);
  });
});