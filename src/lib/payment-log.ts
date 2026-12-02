import type { PaymentMethod } from "./payment-methods";
export type PaymentEntry = {
  id: string; key: string; amount: number; agent: string; at: string;
  method?: PaymentMethod; reference?: string;
  cancelled?: boolean; reason?: string; cancelledBy?: string; cancelledAt?: string;
};
export type PaymentLog = Record<string, PaymentEntry[]>;

/** History rows for one member: logged entries plus a legacy row for any amount paid without a log. */
export function memberHistory(keys: string[], paid: Record<string, number>, log: PaymentEntry[] = []): PaymentEntry[] {
  const rows: PaymentEntry[] = [];
  for (const key of keys) {
    const entries = log.filter((e) => e.key === key);
    const active = entries.filter((e) => !e.cancelled).reduce((s, e) => s + e.amount, 0);
    const rest = (paid[key] || 0) - active;
    if (rest > 0) rows.push({ id: `legacy-${key}`, key, amount: rest, agent: "", at: "" });
    rows.push(...entries);
  }
  return rows;
}
