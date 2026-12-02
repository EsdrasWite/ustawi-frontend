import { describe, it, expect } from "vitest";
import { toFrDate, parseFrDate, frDateLong, frDateFull } from "./fr-date";

describe("fr-date", () => {
  it("shows ISO dates as JJ/MM/AAAA", () => {
    expect(toFrDate("2026-11-13")).toBe("13/11/2026");
    expect(toFrDate("2026-01-01")).toBe("01/01/2026");
    expect(toFrDate("")).toBe("");
    expect(toFrDate(undefined)).toBe("");
  });

  it("parses French typed dates back to ISO", () => {
    expect(parseFrDate("13/11/2026")).toBe("2026-11-13");
    expect(parseFrDate("13-11-2026")).toBe("2026-11-13");
    expect(parseFrDate("13 11 2026")).toBe("2026-11-13");
    expect(parseFrDate("13112026")).toBe("2026-11-13");
    expect(parseFrDate("2026-11-13")).toBe("2026-11-13");
  });

  it("rejects incomplete, impossible or English-ordered dates", () => {
    expect(parseFrDate("13/11")).toBeUndefined();
    expect(parseFrDate("")).toBeUndefined();
    expect(parseFrDate("31/02/2026")).toBeUndefined();
    expect(parseFrDate("31/04/2026")).toBeUndefined();
    expect(parseFrDate("29/02/2026")).toBeUndefined();
    expect(parseFrDate("29/02/2024")).toBe("2024-02-29");
    expect(parseFrDate("11/13/2026")).toBeUndefined();
  });

  it("writes long French labels", () => {
    expect(frDateLong("2026-11-13")).toBe("13 novembre 2026");
    expect(frDateFull("2026-11-13")).toBe("vendredi 13 novembre 2026");
    expect(frDateFull("2026-01-01")).toBe("jeudi 1 janvier 2026");
  });
});
