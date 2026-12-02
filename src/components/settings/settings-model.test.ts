import { describe, expect, it } from "vitest";
import { createSettings, currencies, roles, isUpcomingAmount } from "./settings-model";

describe("settings prototype", () => {
  it("offers CDF and USD currencies", () => {
    expect(currencies).toEqual(["CDF", "USD"]);
  });
  it("offers the four requested roles", () => {
    expect(roles).toEqual(["Administrateur", "Trésorier", "Secrétaire", "Membre", "Invité"]);
  });
  it("keeps simulated permission edits isolated between sessions", () => {
    const first = createSettings();
    const second = createSettings();
    first.permissions.Membre[5] = true;
    expect(second.permissions.Membre[5]).toBe(false);
  });
  it("allows editing a planned amount only before its effective date", () => {
    expect(isUpcomingAmount("2026-12-01", "2026-11-19")).toBe(true);
    expect(isUpcomingAmount("2026-11-19", "2026-11-19")).toBe(false);
    expect(isUpcomingAmount("2026-01-01", "2026-11-19")).toBe(false);
  });
});

describe("Invité role", () => {
  it("starts with no permission", () => {
    expect(createSettings().permissions["Invité"].every((v) => v === false)).toBe(true);
  });
});
