import { describe, it, expect } from "vitest";
import { yearDatesError } from "./fiscal-years";
const y = { id: "y1", start: "2026-01-01", end: "2026-12-31" };
describe("yearDatesError", () => {
  it("refuse une fin qui exclut une cotisation enregistrée", () => {
    expect(yearDatesError(y, "2026-01-01", "2026-05-31", { m1: { "2026-06": 100 } }, [])).toMatch(/cotisations/);
  });
  it("refuse un début qui exclut une dépense", () => {
    expect(yearDatesError(y, "2026-03-01", "2026-12-31", {}, [{ id: "e", date: "2026-02-10", amount: 5, fiscalYearId: "y1" } as never])).toMatch(/dépenses/);
  });
  it("accepte des dates couvrant les opérations", () => {
    expect(yearDatesError(y, "2025-12-01", "2027-01-31", { m1: { "2026-06": 100 } }, [])).toBeUndefined();
  });
});
