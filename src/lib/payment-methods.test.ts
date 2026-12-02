import { describe, it, expect } from "vitest";
import { methodTotals } from "./payment-methods";

describe("methodTotals", () => {
  it("groups Airtel, Orange and M-PESA under Mobile Money and ignores cancelled payments", () => {
    const t = methodTotals([
      { amount: 10 }, { amount: 5, method: "airtel" }, { amount: 7, method: "orange" },
      { amount: 3, method: "mpesa" }, { amount: 100, method: "mpesa", cancelled: true },
    ]);
    expect(t.cash.amount).toBe(10);
    expect(t.mobile).toEqual({ amount: 15, count: 3 });
    expect(t.all.amount).toBe(25);
  });
});
