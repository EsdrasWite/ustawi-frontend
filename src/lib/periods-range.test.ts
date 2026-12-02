import { describe, it, expect } from "vitest";
import { sliceKeys, PDF_MAX_COLUMNS, pdfColumnLabel } from "./periods";
const keys = Array.from({ length: 120 }, (_, i) => `d${i}`);
describe("sliceKeys", () => {
  it("garde la plage incluse", () => expect(sliceKeys(keys, "d10", "d14")).toEqual(["d10","d11","d12","d13","d14"]));
  it("accepte un ordre inversé", () => expect(sliceKeys(keys, "d14", "d10")).toHaveLength(5));
  it("clé inconnue → vide", () => expect(sliceKeys(keys, "x", "d1")).toEqual([]));
  it("limite PDF à 12 colonnes", () => expect(PDF_MAX_COLUMNS).toBe(12));
  it("retire l’année des jours en PDF", () => { expect(pdfColumnLabel("Lun. 12/01/2026")).toBe("Lun. 12/01"); expect(pdfColumnLabel("Jan 2026")).toBe("Jan 2026"); });
});
