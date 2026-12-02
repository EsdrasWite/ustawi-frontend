import type { SetupFrequency } from "./setup";

export type Period = { key: string; short: string; long: string; start: string; end: string };

const MS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
const ML = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (s: string) => new Date(`${s}T00:00:00Z`);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
const DS = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const DL = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const fr = (d: Date) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
/** ISO-8601 week number and week-year of a date. */
export function isoWeek(d: Date): { week: number; year: number } {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { week: Math.ceil(((t.getTime() - y0.getTime()) / 86400000 + 1) / 7), year: t.getUTCFullYear() };
}

export const periodNouns: Record<SetupFrequency, { one: string; many: string; per: string; cumul: string; concerned: string }> = {
  Mensuel: { one: "mois", many: "mois", per: "Par mois", cumul: "Cumulé mensuel", concerned: "Mois concernés" },
  Hebdomadaire: { one: "semaine", many: "semaines", per: "Par semaine", cumul: "Cumulé hebdomadaire", concerned: "Semaines concernées" },
  Journalier: { one: "jour", many: "jours", per: "Par jour", cumul: "Cumulé journalier", concerned: "Jours concernés" },
};

/** Periods covering [startDate, endDate] (YYYY-MM-DD) for the chosen contribution frequency. */
export function generatePeriods(frequency: SetupFrequency, startDate: string, endDate: string): Period[] {
  const out: Period[] = [];
  const end = parse(endDate);
  if (frequency === "Mensuel") {
    let y = Number(startDate.slice(0, 4)), m = Number(startDate.slice(5, 7));
    const ey = end.getUTCFullYear(), em = end.getUTCMonth() + 1;
    while (y < ey || (y === ey && m <= em)) {
      const last = new Date(Date.UTC(y, m, 0));
      out.push({ key: `${y}-${pad(m)}`, short: `${MS[m - 1]} ${y}`, long: `${ML[m - 1]} ${y}`, start: `${y}-${pad(m)}-01`, end: iso(last) });
      m++; if (m > 12) { m = 1; y++; }
    }
    return out;
  }
  const step = frequency === "Hebdomadaire" ? 7 : 1;
  let d = parse(startDate);
  while (d <= end) {
    const s = iso(d);
    const e = iso(addDays(d, step - 1) > end ? end : addDays(d, step - 1));
    if (step === 7) { const w = isoWeek(d); out.push({ key: s, short: `Sem. ${pad(w.week)} ${w.year}`, long: `Semaine ${pad(w.week)} ${w.year}`, start: s, end: e }); }
    else out.push({ key: s, short: `${DS[d.getUTCDay()]} ${fr(d)}`, long: `${DL[d.getUTCDay()]} ${fr(d)}`, start: s, end: e });
    d = addDays(d, step);
  }
  return out;
}

/** Key of the period containing a date (YYYY-MM-DD), or undefined if outside the range. */
export function periodKeyForDate(periods: Period[], date: string): string | undefined {
  const day = date.slice(0, 10);
  return periods.find((p) => p.start <= day && day <= p.end)?.key;
}

/** Nombre maximal de colonnes par export PDF des contributions. */
export const PDF_MAX_COLUMNS = 12;

/** Échéances comprises entre deux clés (incluses, ordre indifférent). */
export function sliceKeys(keys: string[], from: string, to: string): string[] {
  let a = keys.indexOf(from), b = keys.indexOf(to);
  if (a < 0 || b < 0) return [];
  if (a > b) [a, b] = [b, a];
  return keys.slice(a, b + 1);
}

/** Libellé de colonne PDF : retire l'année des jours (« Lun. 12/01/2026 » → « Lun. 12/01 »), déjà indiquée dans l'en-tête. */
export const pdfColumnLabel = (label: string) => label.replace(/^(\S+ \d{2}\/\d{2})\/\d{4}$/, "$1");
