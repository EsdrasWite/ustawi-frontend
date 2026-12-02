import { describe, expect, it } from "vitest";
import { unpaidMemberRows } from "./unpaid-members";
import { Member } from "./members";

const m = (id: string, name: string, active = true): Member => ({
  id,
  name,
  active,
  createdAt: "2026-01-01",
});

const members = [
  m("a", "Alice Kabila"),
  m("b", "Benoit Tshisekedi"),
  m("c", "Céline Mwamba"),
  m("d", "David Ilunga", false),
  m("y", "Yann Nkumu"),
  m("z", "Zoe Nkody"),
];

const contributions = {
  a: { "2026-01": 500, "2026-02": 0, "2026-03": 0 },
  b: { "2026-01": 0, "2026-02": 0, "2026-03": 0 },
  c: { "2026-01": 0, "2026-02": 300, "2026-03": 0 },
  d: { "2026-01": 0, "2026-02": 0, "2026-03": 0 },
  y: { "2026-01": 0, "2026-02": 0, "2026-03": 0 },
  z: { "2026-01": 0, "2026-02": 0, "2026-03": 0 },
};

// Seules les deux premières échéances sont déjà échues.
const elapsed = ["2026-01", "2026-02"];

describe("unpaidMemberRows", () => {
  const rows = unpaidMemberRows(members, contributions, elapsed, "2026-02");

  it("n'inclut ni les membres à jour, ni les inactifs", () => {
    expect(rows.map((r) => r.id)).not.toContain("c");
    expect(rows.map((r) => r.id)).not.toContain("d");
    expect(rows).toHaveLength(4);
  });

  it("compte les périodes écoulées sans versement et le total versé", () => {
    const alice = rows.find((r) => r.id === "a")!;
    expect(alice.missingPeriods).toBe(1);
    expect(alice.totalPaid).toBe(500);
    const benoit = rows.find((r) => r.id === "b")!;
    expect(benoit.missingPeriods).toBe(2);
    expect(benoit.totalPaid).toBe(0);
  });

  it("ignore les échéances futures", () => {
    expect(rows.every((r) => r.missingPeriods <= elapsed.length)).toBe(true);
    expect(rows.find((r) => r.id === "b")!.missingPeriods).toBe(2);
  });

  it("classe les plus en retard d'abord, puis par ordre alphabétique", () => {
    expect(rows.map((r) => r.name)).toEqual([
      "Benoit Tshisekedi",
      "Yann Nkumu",
      "Zoe Nkody",
      "Alice Kabila",
    ]);
  });
});
