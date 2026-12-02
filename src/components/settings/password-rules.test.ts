import { describe, it, expect } from "vitest";
import { isStrongPassword } from "./settings-model";
describe("isStrongPassword", () => {
  it("accepte Congo@243", () => expect(isStrongPassword("Congo@243")).toBe(true));
  it("refuse moins de 6 caractères", () => expect(isStrongPassword("Co@2a")).toBe(false));
  it("refuse sans caractère spécial", () => expect(isStrongPassword("Congo243")).toBe(false));
  it("refuse sans majuscule", () => expect(isStrongPassword("congo@243")).toBe(false));
});
