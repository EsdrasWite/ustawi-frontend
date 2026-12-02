import { Lock } from "lucide-react";

/** Read-only banner shown while an archived fiscal year is displayed. */
export function ArchivedNotice() {
  return (
    <div role="status" className="flex items-center gap-3 rounded-lg border border-info/30 bg-info/10 px-4 py-3 text-sm text-info">
      <Lock className="size-4 shrink-0" />
      Exercice archivé : les données restent consultables mais ne peuvent plus être modifiées. Sélectionnez l'exercice en cours pour faire des changements.
    </div>
  );
}
