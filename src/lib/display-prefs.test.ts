import { describe, it, expect } from "vitest";
import { formatDisplayDate, formatDisplayNumber } from "./display-prefs";

describe("display prefs", () => {
  it("formats dates per chosen format", () => {
    expect(formatDisplayDate("2026-10-17", { dateFormat: "DD/MM/YYYY" })).toBe("17/10/2026");
    expect(formatDisplayDate("2026-10-17", { dateFormat: "YYYY-MM-DD" })).toBe("2026-10-17");
    expect(formatDisplayDate("2026-10-17", { dateFormat: "MM/DD/YYYY" })).toBe("10/17/2026");
  });
  it("formats amounts per separator and decimals", () => {
    expect(formatDisplayNumber(1250000.5, { numberFormat: "1,234.56", decimals: "2" })).toBe("1,250,000.50");
    expect(formatDisplayNumber(1250000.5, { numberFormat: "1 234,56", decimals: "2" })).toBe("1\u202F250\u202F000,50");
    expect(formatDisplayNumber(1250000.5, { numberFormat: "1,234.56", decimals: "0" })).toBe("1,250,001");
  });
});
