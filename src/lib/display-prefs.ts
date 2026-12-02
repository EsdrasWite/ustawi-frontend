import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Préférences d'affichage (onglet Apparence), appliquées dans toute l'application et les exports. */
export type Accent = "Émeraude" | "Bleu" | "Corail" | "Indigo" | "Ambre";
export type DateFormat = "DD/MM/YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
export type NumberFormat = "1 234,56" | "1,234.56";
export type DisplayPrefs = { accent: Accent; dateFormat: DateFormat; numberFormat: NumberFormat; decimals: "0" | "2" };

type Store = DisplayPrefs & { setPrefs: (p: Partial<DisplayPrefs>) => void };

export const defaultPrefs: DisplayPrefs = { accent: "Émeraude", dateFormat: "DD/MM/YYYY", numberFormat: "1 234,56", decimals: "2" };

export const useDisplayPrefs = create<Store>()(persist((set) => ({ ...defaultPrefs, setPrefs: (p) => set(p) }), { name: "kassa-display-prefs" }));

const pad = (n: number) => String(n).padStart(2, "0");

/** Date (ISO `YYYY-MM-DD` ou objet Date) selon le format choisi. "" si invalide. */
export function formatDisplayDate(d?: string | Date, prefs: Pick<DisplayPrefs, "dateFormat"> = useDisplayPrefs.getState()): string {
  if (!d) return "";
  let y: number, m: number, day: number;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) [y, m, day] = d.split("-").map(Number);
  else { const dt = new Date(d); if (isNaN(dt.getTime())) return ""; y = dt.getFullYear(); m = dt.getMonth() + 1; day = dt.getDate(); }
  if (prefs.dateFormat === "YYYY-MM-DD") return `${y}-${pad(m)}-${pad(day)}`;
  if (prefs.dateFormat === "MM/DD/YYYY") return `${pad(m)}/${pad(day)}/${y}`;
  return `${pad(day)}/${pad(m)}/${y}`;
}

/** Nombre selon le séparateur et les décimales choisis (décimales affichées seulement si utiles). */
export function formatDisplayNumber(n: number, prefs: Pick<DisplayPrefs, "numberFormat" | "decimals"> = useDisplayPrefs.getState()): string {
  const max = Number(prefs.decimals);
  const v = Math.round(n * 10 ** max) / 10 ** max;
  const min = v % 1 === 0 ? 0 : max;
  const s = new Intl.NumberFormat("en-US", { minimumFractionDigits: min, maximumFractionDigits: max }).format(v);
  return prefs.numberFormat === "1,234.56" ? s : s.replace(/,/g, "\u202F").replace(".", ",");
}
