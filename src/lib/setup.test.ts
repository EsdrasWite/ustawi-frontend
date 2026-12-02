import { describe, expect, it } from "vitest";
import { associationStepSchema, canLoadDemo, contributionStepSchema, financialStepSchema, inferSetupStatus } from "./setup";

describe("setup", () => {
  it("requires name, description, phone and currency", () => {
    expect(associationStepSchema.safeParse({ name: "", description: "", phone: "", currency: "" }).success).toBe(false);
    expect(associationStepSchema.safeParse({ name: "Horizons", description: "Entraide", phone: "+243 990 000", currency: "USD" }).success).toBe(true);
  });
  it("accepts only monthly, weekly or daily frequency", () => {
    expect(contributionStepSchema.safeParse({ amount: "100", frequency: "Hebdomadaire" }).success).toBe(true);
    expect(contributionStepSchema.safeParse({ amount: "100", frequency: "Annuel" }).success).toBe(false);
  });
  it("rejects a financial year ending before it starts", () => {
    expect(financialStepSchema.safeParse({ start: "2026-12-31", end: "2026-01-01", opening: "0" }).success).toBe(false);
  });
  it("keeps the app locked for fresh installs only", () => {
    expect(inferSetupStatus({ members: [] })).toBe("pending");
    expect(inferSetupStatus({ members: [{}] })).toBe("demo");
  });
  it("hides the demo loader once the configuration is finished", () => {
    expect(canLoadDemo("pending")).toBe(true);
    expect(canLoadDemo("demo")).toBe(true);
    expect(canLoadDemo("configured")).toBe(false);
  });
});
