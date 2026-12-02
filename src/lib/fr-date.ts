/** French date helpers: the app stores ISO `YYYY-MM-DD`, users see and type `JJ/MM/AAAA`. */

const pad = (n: number) => String(n).padStart(2, "0");

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

const isIso = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** True when the ISO date actually exists (rejects 31/02, 30/04, …). */
function validIso(iso: string): boolean {
  const [y, m, d] = iso.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** `2026-11-13` → `13/11/2026`. Returns "" for empty/invalid input. */
export function toFrDate(iso?: string): string {
  if (!iso || !isIso(iso) || !validIso(iso)) return "";
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

/**
 * `13/11/2026` (also `13-11-2026`, `13 11 2026`, `13.11.2026`, `13112026`) → `2026-11-13`.
 * Returns undefined when the text is not a complete, real date.
 */
export function parseFrDate(text: string): string | undefined {
  const raw = text.trim();
  if (!raw) return undefined;
  if (isIso(raw)) return validIso(raw) ? raw : undefined;
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length !== 8) return undefined;
  const iso = `${digits.slice(4, 8)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
  return validIso(iso) ? iso : undefined;
}

/** `2026-11-13` → `13 novembre 2026`. */
export function frDateLong(iso?: string): string {
  if (!iso || !isIso(iso) || !validIso(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** `2026-11-13` → `vendredi 13 novembre 2026`. */
export function frDateFull(iso?: string): string {
  if (!iso || !isIso(iso) || !validIso(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${frDateLong(iso)}`;
}

export const frMonthNames = MONTHS;
export const isoPad = pad;
