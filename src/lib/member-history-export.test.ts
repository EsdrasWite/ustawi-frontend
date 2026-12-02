import { describe, expect, it, vi } from "vitest";
import { generatePeriods } from "./periods";
import { memberContributionHistory } from "./member-contribution-history";
import { createMemberHistoryPdf, statusRecap } from "./member-history-export";

const table = vi.hoisted(() => vi.fn());
vi.mock("jspdf-autotable", () => ({ default: table }));

describe("member history PDF", () => {
  it("exports only the selected paid, unpaid and partial months with their net total", async () => {
    const history = memberContributionHistory(generatePeriods("Mensuel", "2026-01-01", "2026-04-30"),
      { "2026-01": 900, "2026-02": 100, "2026-04": 25 }, "2026-02", "2026-04", () => 100);
    await createMemberHistoryPdf({ ...history, memberName: "Élodie Test", yearName: "2026", currency: "CDF", associationName: "Association Test" });
    expect(table.mock.calls[0][1].body).toEqual([
      ["Février 2026", "Payé", "100 CDF"], ["Mars 2026", "Impayé", "0 CDF"], ["Avril 2026", "Partiel", "25 CDF"],
    ]);
    expect(table.mock.calls[0][1].foot).toEqual([["Total de la période", "", "125 CDF"]]);
  });

  it("recaps paid, partial and unpaid statuses of the selected period", () => {
    const history = memberContributionHistory(generatePeriods("Mensuel", "2026-01-01", "2026-04-30"),
      { "2026-01": 900, "2026-02": 100, "2026-04": 25 }, "2026-02", "2026-04", () => 100);
    expect(statusRecap(history.rows)).toEqual({ paid: 1, partial: 1, empty: 1 });
  });
});