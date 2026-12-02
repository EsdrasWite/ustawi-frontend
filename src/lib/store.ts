import { useAccess } from "./access";
import type { PaymentMethod } from "./payment-methods";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ExpenseRecipient } from "./expenses";
import { Member, MemberDraft, memberDetails } from "./members";
import { DemoCredential, defaultDemoCredential, hashDemoPassword, migrateDemoState, verifyDemoPassword } from "./demo-password";
export type { Member } from "./members";
import { SetupConfig, SetupStatus, inferSetupStatus } from "./setup";
import { useAppSettings } from "./app-settings";
import type { PaymentEntry, PaymentLog } from "./payment-log";
import { useMemo } from "react";
import { formatDisplayNumber } from "./display-prefs";
import { FiscalYear, yearCurrency, isYearMember, expenseInYear, closingBalance, newYearOpening, rolloverMembers, isActiveYearArchived, type NewYearOptions, type YearCarry, yearName, yearDatesError } from "./fiscal-years";

export type Expense = {
  id: string;
  date: string; // ISO yyyy-mm-dd
  description: string;
  amount: number;
  category?: string;
  cancelled?: boolean;
  recipient?: ExpenseRecipient;
  fiscalYearId?: string;
};

// Contributions: { [memberId]: { [monthKey]: amount } }
// monthKey format: "YYYY-MM"
export type Contributions = Record<string, Record<string, number>>;

export type UserProfile = {
  name: string;
  email: string;
  role: string;
  avatarUrl?: string;
};

type State = {
  members: Member[];
  expenses: Expense[];
  contributions: Contributions;
  currency: string;
  theme: "light" | "dark";
  monthRangeEnd: string; // "YYYY-MM" — extensible end of months
  sidebarCollapsed: boolean;
  profile: UserProfile;
  isAuthenticated: boolean;
  demoCredential: DemoCredential;
  verifyPassword: (password: string) => boolean;
  setupStatus: SetupStatus;
  setupConfig?: SetupConfig;
  loadDemoSetup: () => void;
  endDemo: () => void;
  completeSetup: (c: SetupConfig) => void;
  fiscalYears: FiscalYear[];
  activeYearId?: string;
  createFiscalYear: (start: string, end: string, options: NewYearOptions) => void;
  selectFiscalYear: (id: string) => void;
  updateFiscalYearDates: (id: string, start: string, end: string) => string | undefined;
  closeFiscalYear: (id: string) => void;
  joinFiscalYear: (memberId: string) => void;

  login: (identifier: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;

  // members
  addMember: (name: string | MemberDraft) => void;
  updateMember: (id: string, patch: Partial<Member>) => void;
  removeMember: (id: string) => void;

  // expenses
  addExpense: (e: Omit<Expense, "id">) => void;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  removeExpense: (id: string) => void;

  // contributions
  setContribution: (memberId: string, monthKey: string, amount: number) => void;
  paymentLog: PaymentLog;
  recordPayment: (memberId: string, key: string, amount: number, method?: PaymentMethod, reference?: string) => void;
  cancelPayment: (memberId: string, entry: PaymentEntry, reason: string) => void;

  setCurrency: (c: string) => void;
  setTheme: (t: "light" | "dark") => void;
  addNextMonth: () => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (v: boolean) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  changePassword: (current: string, next: string) => { ok: boolean; error?: string };

  resetAll: () => void;
  seedDemo: () => void;
};

const uid = () => Math.random().toString(36).slice(2, 10);

export const useStore = create<State>()(
  persist(
    (set): State => ({
      members: [],
      expenses: [],
      contributions: {},
      currency: "€",
      theme: "dark",
      monthRangeEnd: "2026-12",
      sidebarCollapsed: false,
      profile: {
        name: "Admin Kassa",
        email: "admin@kassa.app",
        role: "Trésorier",
        avatarUrl: "",
      },
      isAuthenticated: false,
      demoCredential: defaultDemoCredential,
      setupStatus: "pending",
      setupConfig: undefined,
      fiscalYears: [],
      activeYearId: undefined,
      createFiscalYear: (start, end, o) => {
        const s = useStore.getState();
        if (!s.setupConfig) return;
        const years = ensureYears(s).map((y) => ({ ...y, amount: y.amount ?? s.setupConfig!.contribution.amount, frequency: y.frequency ?? s.setupConfig!.contribution.frequency, currency: yearCurrency(y, s.setupConfig!.association.currency) }));
        const latest = [...years].sort((a, b) => a.end.localeCompare(b.end)).at(-1)!;
        const closing = closingBalance(latest, s.contributions, s.expenses);
        const opening = newYearOpening(closing, o);
        const carry: YearCarry | undefined = o.carryBalance
          ? { fromYearId: latest.id, fromYearName: latest.name, fromCurrency: yearCurrency(latest, s.setupConfig.association.currency), fromAmount: closing, rate: o.rate && o.rate > 0 ? o.rate : undefined }
          : undefined;
        const next: FiscalYear = { id: uid(), name: o.name?.trim() || yearName(start, end), start, end, opening, status: "open", amount: o.amount, frequency: o.frequency, currency: o.currency || s.setupConfig.association.currency, carry };
        const fiscalYears = [...years.map((y) => (y.status === "open" ? { ...y, status: "archived" as const, closing: closingBalance(y, s.contributions, s.expenses) } : y)), next];
        const setupConfig = { ...s.setupConfig, association: { ...s.setupConfig.association, currency: next.currency as "CDF" | "USD" }, contribution: { amount: o.amount, frequency: o.frequency }, financial: { start, end, opening } };
        applySetupConfig(setupConfig);
        set({ currency: next.currency, fiscalYears, activeYearId: next.id, setupConfig, expenses: stampExpenses(s.expenses, latest.id), members: rolloverMembers(s.members, years.map((y) => y.id), latest.id, next.id, o.keepMembers) });
      },
      joinFiscalYear: (memberId) => {
        set((s) => {
          const id = s.activeYearId;
          if (!id || isActiveYearArchived(s)) return {};
          const ids = ensureYears(s).map((y) => y.id);
          return { members: s.members.map((m) => (m.id === memberId ? { ...m, fiscalYearIds: [...new Set([...(m.fiscalYearIds ?? ids), id])] } : m)) };
        });
      },
      updateFiscalYearDates: (id, start, end) => {
        const s = useStore.getState();
        const ys = ensureYears(s);
        const y = ys.find((x) => x.id === id);
        if (!y || y.status !== "open") return "Exercice introuvable ou archivé";
        const err = yearDatesError(y, start, end, s.contributions, s.expenses);
        if (err) return err;
        const fiscalYears = ys.map((x) => (x.id === id ? { ...x, start, end } : x));
        set({ fiscalYears });
        if (s.setupConfig && (s.activeYearId ?? id) === id) {
          const setupConfig = { ...s.setupConfig, financial: { ...s.setupConfig.financial, start, end } };
          applySetupConfig(setupConfig);
          set({ setupConfig });
        }
        return undefined;
      },
      closeFiscalYear: (id) => {
        const s = useStore.getState();
        set({ fiscalYears: ensureYears(s).map((y) => (y.id === id && y.status === "open" ? { ...y, status: "archived" as const, closing: closingBalance(y, s.contributions, s.expenses) } : y)) });
      },
      selectFiscalYear: (id) => {
        const s = useStore.getState();
        const y = ensureYears(s).find((x) => x.id === id);
        if (!y || !s.setupConfig) return;
        const contribution = { amount: y.amount ?? s.setupConfig.contribution.amount, frequency: y.frequency ?? s.setupConfig.contribution.frequency };
        const currency = yearCurrency(y, s.setupConfig.association.currency);
        const setupConfig = { ...s.setupConfig, association: { ...s.setupConfig.association, currency: currency as "CDF" | "USD" }, contribution, financial: { start: y.start, end: y.end, opening: y.opening } };
        applySetupConfig(setupConfig);
        set({ currency, fiscalYears: ensureYears(s), activeYearId: id, setupConfig });
      },
      loadDemoSetup: () => {
        useStore.getState().seedDemo();
        set({ setupStatus: "demo" });
      },
      endDemo: () => set({ setupStatus: "pending", members: [], expenses: [], contributions: {}, paymentLog: {}, monthRangeEnd: "2026-12" }),
      completeSetup: (c) => {
        applySetupConfig(c);
        set({ setupStatus: "configured", setupConfig: c, fiscalYears: [], activeYearId: undefined, currency: c.association.currency, members: [], expenses: [], contributions: {} });
      },
      verifyPassword: (password) => verifyDemoPassword(password, useStore.getState().demoCredential),

      login: (identifier, password) => {
        const s = useStore.getState();
        const id = identifier.trim().toLowerCase();
        const matchEmail = id === s.profile.email.toLowerCase();
        const matchAdmin = id === "admin" && s.profile.email === "admin@kassa.app";
        if (!(matchEmail || matchAdmin)) {
          const res = useAccess.getState().authenticate(identifier, password);
          if (res.ok) set({ isAuthenticated: true });
          return res;
        }
        if (!s.verifyPassword(password)) return { ok: false, error: "Identifiants incorrects" };
        useAccess.getState().signOutUser();
        set({ isAuthenticated: true });
        return { ok: true };
      },
      logout: () => { useAccess.getState().signOutUser(); set({ isAuthenticated: false }); },



      addMember: (name) =>
        set((s) => ({
          members: [
            ...s.members,
            { id: uid(), ...(typeof name === "string" ? { name: name.trim() } : memberDetails(name)), active: true, status: "Actif", createdAt: new Date().toISOString(), ...(s.activeYearId ? { fiscalYearIds: [s.activeYearId] } : {}) },
          ],
        })),
      updateMember: (id, patch) =>
        set((s) => ({ members: s.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      removeMember: (id) =>
        set((s) => {
          const { [id]: _, ...rest } = s.contributions;
          return { members: s.members.filter((m) => m.id !== id), contributions: rest };
        }),

      addExpense: (e) => set((s) => isActiveYearArchived(s) ? {} : ({ expenses: [...s.expenses, { ...e, id: uid(), fiscalYearId: e.fiscalYearId ?? currentYearId(s) }] })),
      updateExpense: (id, patch) =>
        set((s) => isActiveYearArchived(s) ? {} : ({ expenses: s.expenses.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      removeExpense: (id) => set((s) => ({ expenses: s.expenses.filter((x) => x.id !== id) })),

      paymentLog: {},
      recordPayment: (memberId, key, amount, method = "cash", reference) =>
        set((s) => {
          if (isActiveYearArchived(s) || amount <= 0) return {};
          const entry: PaymentEntry = { id: uid(), key, amount, agent: s.profile.name, at: new Date().toISOString(), method, ...(reference ? { reference } : {}) };
          const paid = (s.contributions[memberId]?.[key] || 0) + amount;
          return {
            contributions: { ...s.contributions, [memberId]: { ...(s.contributions[memberId] || {}), [key]: paid } },
            paymentLog: { ...s.paymentLog, [memberId]: [...(s.paymentLog[memberId] || []), entry] },
          };
        }),
      cancelPayment: (memberId, entry, reason) =>
        set((s) => {
          if (isActiveYearArchived(s) || entry.cancelled) return {};
          const row = { ...(s.contributions[memberId] || {}) };
          const left = (row[entry.key] || 0) - entry.amount;
          if (left > 0) row[entry.key] = left; else delete row[entry.key];
          const done = { ...entry, cancelled: true, reason, cancelledBy: s.profile.name, cancelledAt: new Date().toISOString() };
          const list = s.paymentLog[memberId] || [];
          const log = list.some((e) => e.id === entry.id) ? list.map((e) => (e.id === entry.id ? done : e)) : [...list, done];
          return { contributions: { ...s.contributions, [memberId]: row }, paymentLog: { ...s.paymentLog, [memberId]: log } };
        }),
      setContribution: (memberId, monthKey, amount) =>
        set((s) => {
          if (isActiveYearArchived(s)) return {};
          const memberCtx = { ...(s.contributions[memberId] || {}) };
          if (!amount || amount <= 0) {
            delete memberCtx[monthKey];
          } else {
            memberCtx[monthKey] = amount;
          }
          return { contributions: { ...s.contributions, [memberId]: memberCtx } };
        }),

      setCurrency: (c) => set({ currency: c }),
      setTheme: (t) => set({ theme: t }),
      addNextMonth: () =>
        set((s) => ({ monthRangeEnd: nextMonthKey(s.monthRangeEnd) })),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
      updateProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      changePassword: (current, next) => {
        const s = useStore.getState();
        if (!s.verifyPassword(current)) return { ok: false, error: "Mot de passe actuel incorrect" };
        if (!next || next.length < 6) return { ok: false, error: "Le nouveau mot de passe doit contenir au moins 6 caractères" };
        set({ demoCredential: hashDemoPassword(next) });
        return { ok: true };
      },

      resetAll: () => set({ members: [], expenses: [], contributions: {}, paymentLog: {}, monthRangeEnd: "2026-12" }),

      seedDemo: () => {
        const names = ["Aïcha Diop", "Karim Benali", "Léa Martin", "Tomas Silva", "Yuki Tanaka", "Noor Hassan"];
        const members: Member[] = names.map((n) => ({
          id: uid(),
          name: n,
          active: true,
          createdAt: new Date().toISOString(),
        }));
        const months = generateMonthRange("2025-10", "2026-12");
        const contributions: Contributions = {};
        members.forEach((m, i) => {
          contributions[m.id] = {};
          months.slice(0, 5 + i).forEach((mk, idx) => {
            if ((idx + i) % 4 === 0) return;
            contributions[m.id][mk] = 50 + Math.floor(Math.random() * 4) * 25;
          });
        });
        const expenses: Expense[] = [
          { id: uid(), date: "2025-10-12", description: "Location salle réunion", amount: 120 },
          { id: uid(), date: "2025-11-05", description: "Fournitures", amount: 45 },
          { id: uid(), date: "2025-12-20", description: "Évènement de fin d'année", amount: 380 },
          { id: uid(), date: "2026-02-10", description: "Frais bancaires", amount: 18 },
          { id: uid(), date: "2026-04-22", description: "Don solidaire", amount: 200 },
        ];
        set({ members, contributions, expenses });
      },
    }),
    {
      name: "kassa-finance-v1",
      version: 2,
      migrate: (state) => {
        const s = migrateDemoState(state) as Partial<State>;
        return { ...s, setupStatus: inferSetupStatus(s) };
      },
      onRehydrateStorage: () => (s) => { if (s?.setupConfig) applySetupConfig(s.setupConfig); },
    }
  )
);

// ---------- Helpers ----------
/** Id of the fiscal year currently selected (or open), including the virtual initial one. */
export function currentYearId(s: { fiscalYears?: FiscalYear[]; setupConfig?: SetupConfig; activeYearId?: string }): string | undefined {
  const ys = ensureYears(s);
  return (ys.find((y) => y.id === s.activeYearId) ?? ys.find((y) => y.status === "open"))?.id;
}
/** Attaches expenses recorded without a fiscal year to the given year so they never leak into a later one. */
export function stampExpenses(expenses: Expense[], yearId: string): Expense[] {
  return expenses.map((e) => (e.fiscalYearId ? e : { ...e, fiscalYearId: yearId }));
}
/** Fiscal years list, deriving the first one from the initial setup for older stores. */
export function ensureYears(s: { fiscalYears?: FiscalYear[]; setupConfig?: SetupConfig }): FiscalYear[] {
  if (s.fiscalYears?.length) return s.fiscalYears;
  if (!s.setupConfig) return [];
  const f = s.setupConfig.financial;
  return [{ id: "initial", name: yearName(f.start, f.end), start: f.start, end: f.end, opening: Number(f.opening) || 0, status: "open" }];
}
export const MONTH_RANGE_START = "2025-10";
export const MONTH_RANGE_END_DEFAULT = "2026-12";
/** @deprecated use store.monthRangeEnd */
export const MONTH_RANGE_END = MONTH_RANGE_END_DEFAULT;

export function nextMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const nm = m === 12 ? 1 : m + 1;
  const ny = m === 12 ? y + 1 : y;
  return `${ny}-${String(nm).padStart(2, "0")}`;
}

export function generateMonthRange(start: string, end: string): string[] {
  const [sy, sm] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  const out: string[] = [];
  let y = sy, m = sm;
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}

const MONTH_LABELS_FR = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
export function formatMonthShort(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `${MONTH_LABELS_FR[m - 1]} ${String(y).slice(2)}`;
}
export function formatMonthLong(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const long = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
  return `${long[m - 1]} ${y}`;
}

export function dateToMonthKey(date: string): string {
  return date.slice(0, 7);
}

export function formatMoney(n: number, currency = "€"): string {
  return `${formatDisplayNumber(n)} ${currency}`;
}

export function applySetupConfig(c: SetupConfig) {
  useAppSettings.getState().applySettings({
    currency: c.association.currency,
    monthlyAmount: c.contribution.amount,
    frequency: c.contribution.frequency,
    fyStart: c.financial.start.slice(0, 7),
    fyEnd: c.financial.end.slice(0, 7),
    fyStartDate: c.financial.start,
    fyEndDate: c.financial.end,
    history: [{ amount: c.contribution.amount, from: c.financial.start.slice(0, 7) }],
  });
}

export function lastDayOfMonthKey(mk: string): string {
  const [y, m] = mk.split("-").map(Number);
  return `${mk}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
}

/** Active fiscal year (or the virtual initial one). */
export function useActiveYear(): FiscalYear | undefined {
  const fiscalYears = useStore((s) => s.fiscalYears);
  const activeYearId = useStore((s) => s.activeYearId);
  const setupConfig = useStore((s) => s.setupConfig);
  return useMemo(() => {
    const ys = ensureYears({ fiscalYears, setupConfig });
    return ys.find((y) => y.id === activeYearId) ?? ys.find((y) => y.status === "open");
  }, [fiscalYears, activeYearId, setupConfig]);
}
/** Members enrolled in the selected fiscal year. */
export function useYearMembers(): Member[] {
  const members = useStore((s) => s.members);
  const id = useStore((s) => s.activeYearId);
  return useMemo(() => members.filter((m) => isYearMember(m, id)), [members, id]);
}
/** Expenses of the selected fiscal year. */
export function useYearExpenses(): Expense[] {
  const expenses = useStore((s) => s.expenses);
  const y = useActiveYear();
  return useMemo(() => expenses.filter((e) => expenseInYear(e, y)), [expenses, y]);
}
