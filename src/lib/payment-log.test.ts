import { describe, it, expect } from "vitest";
import { memberHistory } from "./payment-log";

describe("payment history", () => {
  it("keeps cancelled entries and adds a legacy row for unlogged amounts", () => {
    const rows = memberHistory(["2026-01"], { "2026-01": 30 }, [
      { id: "a", key: "2026-01", amount: 10, agent: "Admin", at: "x" },
      { id: "b", key: "2026-01", amount: 5, agent: "Admin", at: "x", cancelled: true, reason: "Erreur" },
    ]);
    expect(rows.map((r) => [r.id, r.amount, !!r.cancelled])).toEqual([["legacy-2026-01", 20, false], ["a", 10, false], ["b", 5, true]]);
  });
});
