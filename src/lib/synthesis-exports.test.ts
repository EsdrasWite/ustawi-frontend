import { describe, expect, it } from "vitest";
import { synthesisTotals } from "./synthesis-exports";
import { drawAssociationLogo } from "./member-exports";
import type { SynthesisRow } from "./synthesis-exports";

const row = (long: string, contrib: number, expense: number, balance: number): SynthesisRow =>
  ({ long, contrib, expense, cumContrib: contrib, cumExpense: expense, balance });

describe("synthesis export header", () => {
  it("totals contributions, expenses and the closing balance of the range", () => {
    const totals = synthesisTotals([
      row("Janvier 2026", 1000, 200, 800),
      row("Février 2026", 500, 0, 1300),
    ], 500);
    expect(totals).toEqual({ contrib: 1500, expense: 200, balance: 1300 });
  });

  it("falls back to the opening balance when the range is empty", () => {
    expect(synthesisTotals([], 500)).toEqual({ contrib: 0, expense: 0, balance: 500 });
  });

  it("draws the validated association logo at the top right of the page", () => {
    const drawn: unknown[][] = [];
    const doc = {
      getImageProperties: () => ({ width: 300, height: 150 }),
      addImage: (...args: unknown[]) => { drawn.push(args); return undefined; },
    };
    drawAssociationLogo(doc, "data:image/png;base64,AAA", 283);
    // 300x150 ramené dans 20x16 mm → 20x10 mm, collé au bord droit (283 - 20).
    expect(drawn).toEqual([["data:image/png;base64,AAA", "PNG", 263, 7, 20, 10]]);
  });

  it("leaves the header bare when no logo was validated or the image is unreadable", () => {
    const drawn: unknown[][] = [];
    const doc = {
      getImageProperties: () => { throw new Error("illisible"); },
      addImage: (...args: unknown[]) => { drawn.push(args); return undefined; },
    };
    drawAssociationLogo(doc, "data:image/png;base64,AAA", 283);
    drawAssociationLogo(doc, "", 283);
    expect(drawn).toEqual([]);
  });
});
