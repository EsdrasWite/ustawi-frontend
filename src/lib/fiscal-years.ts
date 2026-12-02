import type { Contributions, Expense, Member } from "./store";
import type { SetupFrequency } from "./setup";

/** How an opening balance was carried over from the previous fiscal year. */
export type YearCarry = { fromYearId?: string; fromYearName: string; fromCurrency: string; fromAmount: number; rate?: number };

export type FiscalYear = { id: string; name: string; start: string; end: string; opening: number; status: "open" | "archived"; closing?: number; amount?: number; frequency?: SetupFrequency; currency?: string; carry?: YearCarry };

export type NewYearOptions = { name?: string; carryBalance: boolean; opening?: number; keepMembers: boolean; amount: number; frequency: SetupFrequency; currency?: string; rate?: number };

/** Opening balance of a new year: previous closing when carried over, otherwise the chosen amount (default 0). */
export function newYearOpening(closing: number, o: Pick<NewYearOptions, "carryBalance" | "opening" | "rate">): number {
  return o.carryBalance ? Math.round(closing * (o.rate && o.rate > 0 ? o.rate : 1) * 100) / 100 : Math.max(0, Number(o.opening) || 0);
}

/** Membership: legacy members without enrolment list belong to every year. */
export function isYearMember(m: Pick<Member, "fiscalYearIds">, yearId?: string): boolean {
  return !yearId || !m.fiscalYearIds || m.fiscalYearIds.includes(yearId);
}

/** Enrols members for a new year: stamps legacy members with existing years; when kept, every member of the previous year joins. */
export function rolloverMembers(members: Member[], existingIds: string[], prevId: string | undefined, nextId: string, keep: boolean): Member[] {
  return members.map((m) => {
    const ids = m.fiscalYearIds ?? existingIds;
    const join = keep && (!prevId || ids.includes(prevId));
    return { ...m, fiscalYearIds: join ? [...ids, nextId] : ids };
  });
}

/** Expenses belong to the year they were recorded in; legacy ones are matched by date. */
export function expenseInYear(e: Pick<Expense, "fiscalYearId" | "date">, y?: Pick<FiscalYear, "id" | "start" | "end">): boolean {
  if (!y) return true;
  return e.fiscalYearId ? e.fiscalYearId === y.id : e.date >= y.start && e.date <= y.end;
}

/** Archived years are read-only. */
export function isActiveYearArchived(s: { fiscalYears?: FiscalYear[]; activeYearId?: string }): boolean {
  return Boolean(s.fiscalYears?.find((y) => y.id === s.activeYearId)?.status === "archived");
}

/** True when a period key ("YYYY-MM" or "YYYY-MM-DD") belongs to [start, end]. */
export function keyInYear(key: string, start: string, end: string): boolean {
  return key.length === 7 ? key >= start.slice(0, 7) && key <= end.slice(0, 7) : key >= start && key <= end;
}

/** Final balance of a fiscal year: opening + contributions − non-cancelled expenses within its dates. */
export function closingBalance(y: Pick<FiscalYear, "start" | "end" | "opening"> & { id?: string }, contributions: Contributions, expenses: Expense[]): number {
  let total = y.opening;
  for (const row of Object.values(contributions)) for (const [k, v] of Object.entries(row)) if (keyInYear(k, y.start, y.end)) total += Number(v) || 0;
  for (const e of expenses) if (!e.cancelled && expenseInYear(e, { id: y.id ?? "", start: y.start, end: y.end })) total -= e.amount;
  return total;
}

/** Totals of a fiscal year, consistent with closingBalance: contributions, non-cancelled expenses and resulting balance. */
export function yearTotals(y: Pick<FiscalYear, "start" | "end" | "opening"> & { id?: string }, contributions: Contributions, expenses: Expense[]): { opening: number; contributions: number; expenses: number; balance: number } {
  let c = 0, e = 0;
  for (const row of Object.values(contributions)) for (const [k, v] of Object.entries(row)) if (keyInYear(k, y.start, y.end)) c += Number(v) || 0;
  for (const x of expenses) if (!x.cancelled && expenseInYear(x, { id: y.id ?? "", start: y.start, end: y.end })) e += x.amount;
  return { opening: y.opening, contributions: c, expenses: e, balance: y.opening + c - e };
}

export function yearName(start: string, end: string): string {
  const a = start.slice(0, 4), b = end.slice(0, 4);
  return a === b ? `Exercice ${a}` : `Exercice ${a}–${b}`;
}

/** Prefix of every new fiscal year name: "Exercice <current year>". */
export function yearPrefix(now: Date = new Date()): string {
  return `Exercice ${now.getFullYear()}`;
}

/** Full new year name: fixed prefix followed by the optional user suffix. */
export function prefixedYearName(suffix: string, now: Date = new Date()): string {
  const t = suffix.trim();
  return t ? `${yearPrefix(now)} ${t}` : yearPrefix(now);
}

/** Validates new fiscal year dates: start year not before the current year, start year not after end year, end after start. */
export function newYearError(_years: FiscalYear[], start: string, end: string, now: Date = new Date()): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return "Dates requises";
  const sy = Number(start.slice(0, 4)), ey = Number(end.slice(0, 4));
  if (sy < now.getFullYear()) return `L'année de début ne peut pas être antérieure à ${now.getFullYear()}.`;
  if (sy > ey) return "L'année de début ne peut pas être postérieure à l'année de fin.";
  if (end <= start) return "La fin doit être après le début";
  return undefined;
}

/** Currency of a fiscal year, falling back to the association default for legacy years. */
export function yearCurrency(y: Pick<FiscalYear, "currency"> | undefined, fallback: string): string {
  return y?.currency || fallback;
}

export type CarryRecap = { fromYearName: string; fromCurrency: string; fromAmount: number; toCurrency: string; toAmount: number; rate?: number; converted: boolean };

/** Recap of a year's carried opening balance: source amount, resulting amount and rate used. Null when the year did not start from a carried balance. */
export function carryRecap(y: Pick<FiscalYear, "opening" | "currency" | "carry"> | undefined, fallbackCurrency: string): CarryRecap | null {
  const carry = y?.carry;
  if (!carry) return null;
  const rate = carry.rate && carry.rate > 0 ? carry.rate : undefined;
  return {
    fromYearName: carry.fromYearName,
    fromCurrency: carry.fromCurrency,
    fromAmount: carry.fromAmount,
    toCurrency: y!.currency || fallbackCurrency,
    toAmount: Math.round(y!.opening * 100) / 100,
    rate,
    converted: Boolean(rate),
  };
}

/** Exchange rate in French decimal notation, e.g. "1 CDF = 0,00036 USD". */
export function formatCarryRate(rate: number, from: string, to: string): string {
  return `1 ${from} = ${rate.toLocaleString("fr-FR", { maximumFractionDigits: 8 })} ${to}`;
}

/** Edited dates must still cover every recorded contribution and expense of the year. */
export function yearDatesError(y: Pick<FiscalYear, "id" | "start" | "end">, start: string, end: string, contributions: Contributions, expenses: Expense[]): string | undefined {
  if (!start || !end) return "Dates obligatoires";
  if (end <= start) return "La date de fin doit être postérieure à la date de début.";
  for (const row of Object.values(contributions)) for (const [k, v] of Object.entries(row)) {
    if (!(Number(v) > 0) || !keyInYear(k, y.start, y.end)) continue;
    if (!keyInYear(k, start, end)) return `Les dates doivent couvrir les cotisations déjà enregistrées (${k}).`;
  }
  for (const e of expenses) if (!e.cancelled && expenseInYear(e, y) && (e.date < start || e.date > end)) return `Les dates doivent couvrir les dépenses déjà enregistrées (${e.date}).`;
  return undefined;
}
