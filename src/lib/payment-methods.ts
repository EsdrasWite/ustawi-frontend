export type PaymentMethod = "cash" | "airtel" | "orange" | "mpesa" | "card";
export type MethodGroup = "cash" | "mobile";

export const PAYMENT_METHODS: { id: PaymentMethod; label: string; short: string; group: MethodGroup }[] = [
  { id: "cash", label: "Espèces", short: "$", group: "cash" },
  { id: "airtel", label: "Airtel Money", short: "A", group: "mobile" },
  { id: "orange", label: "Orange Money", short: "OM", group: "mobile" },
  { id: "mpesa", label: "M-PESA", short: "M", group: "mobile" },
];

export const methodOf = (m?: PaymentMethod) => PAYMENT_METHODS.find((x) => x.id === (m ?? "cash")) ?? PAYMENT_METHODS[0];

/** Totals of non-cancelled payments, per method and per group. Missing method = cash (legacy). */
export function methodTotals(entries: { amount: number; method?: PaymentMethod; cancelled?: boolean }[]) {
  const byMethod = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.id, { amount: 0, count: 0 }])) as Record<PaymentMethod, { amount: number; count: number }>;
  for (const e of entries) {
    if (e.cancelled) continue;
    const t = byMethod[e.method && byMethod[e.method] ? e.method : "cash"]; t.amount += e.amount; t.count++;
  }
  const group = (g: MethodGroup) => PAYMENT_METHODS.filter((m) => m.group === g).reduce((s, m) => ({ amount: s.amount + byMethod[m.id].amount, count: s.count + byMethod[m.id].count }), { amount: 0, count: 0 });
  const all = PAYMENT_METHODS.reduce((s, m) => ({ amount: s.amount + byMethod[m.id].amount, count: s.count + byMethod[m.id].count }), { amount: 0, count: 0 });
  return { byMethod, cash: group("cash"), mobile: group("mobile"), all };
}
