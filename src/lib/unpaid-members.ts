import { Member } from "./members";
import { Contributions } from "./store";

export type UnpaidMemberRow = {
  id: string;
  name: string;
  /** Total versé sur les périodes écoulées de l'exercice. */
  totalPaid: number;
  /** Nombre de périodes écoulées sans le moindre versement. */
  missingPeriods: number;
};

/**
 * Membres actifs n'ayant rien versé sur la période de référence, les plus en
 * retard d'abord. `keys` ne contient que les périodes déjà échues, pour que le
 * retard cumulé ne compte pas les échéances futures.
 */
export function unpaidMemberRows(
  members: Member[],
  contributions: Contributions,
  keys: string[],
  referenceKey: string
): UnpaidMemberRow[] {
  return members
    .filter((m) => m.active && !(contributions[m.id]?.[referenceKey] > 0))
    .map((m) => {
      const row = contributions[m.id] ?? {};
      return {
        id: m.id,
        name: m.name,
        totalPaid: keys.reduce((sum, k) => sum + (row[k] ?? 0), 0),
        missingPeriods: keys.reduce((n, k) => n + ((row[k] ?? 0) > 0 ? 0 : 1), 0),
      };
    })
    .sort(
      (a, b) =>
        b.missingPeriods - a.missingPeriods ||
        a.name.localeCompare(b.name, "fr", { sensitivity: "base" })
    );
}
