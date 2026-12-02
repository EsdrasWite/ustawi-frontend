import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/store";
import { UnpaidMemberRow } from "@/lib/unpaid-members";

const initialsOf = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

/** Liste complète des membres sans versement sur la période de référence. */
export function UnpaidMembersDialog({ rows, referenceLabel, currency, onClose }: {
  rows: UnpaidMemberRow[];
  referenceLabel: string;
  currency: string;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const search = q.trim().toLowerCase();
  const shown = useMemo(
    () => rows.filter((r) => !search || r.name.toLowerCase().includes(search)),
    [rows, search]
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-lg max-h-[88dvh] rounded-lg flex flex-col gap-0 p-0 overflow-hidden bg-card">
        <DialogHeader className="px-5 py-5 sm:px-7 sm:py-6 text-left shrink-0 border-b border-border bg-muted/30 space-y-0">
          <DialogDescription className="text-xs font-medium mb-4 pr-8">Alerte de cotisation</DialogDescription>
          <DialogTitle className="font-display text-xl leading-snug tracking-normal break-words">
            Membres non payés
          </DialogTitle>
          <p className="mt-2 text-sm text-muted-foreground break-words">
            {rows.length} membre{rows.length > 1 ? "s" : ""} sans versement
            {referenceLabel ? ` · ${referenceLabel}` : ""}
          </p>
        </DialogHeader>

        <div className="shrink-0 px-5 sm:px-7 py-3 border-b border-border">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Rechercher un membre"
              className="pl-9 h-10"
              aria-label="Rechercher un membre"
            />
          </div>
        </div>

        <ul className="min-h-0 flex-1 overflow-y-auto divide-y divide-border/60 px-5 sm:px-7">
          {shown.map((r) => (
            <li key={r.id} className="flex items-start gap-3 py-3">
              <span
                aria-hidden
                className="size-9 shrink-0 rounded-lg bg-warning/10 text-warning flex items-center justify-center font-display text-sm font-semibold"
              >
                {initialsOf(r.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium break-words">{r.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {r.missingPeriods} période{r.missingPeriods > 1 ? "s" : ""} sans versement
                </p>
              </div>
              <span className="shrink-0 text-sm font-mono font-semibold tabular">
                {formatMoney(r.totalPaid, currency)}
              </span>
            </li>
          ))}
          {shown.length === 0 && (
            <li className="py-8 text-center text-sm text-muted-foreground break-words">
              Aucun membre ne correspond à « {q.trim()} ».
            </li>
          )}
        </ul>

        <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-t border-border bg-muted/20">
          <p className="min-w-0 text-xs text-muted-foreground flex items-center gap-2">
            <Users className="size-4 shrink-0" />
            {shown.length} sur {rows.length} affiché{shown.length > 1 ? "s" : ""}
          </p>
          <Button asChild variant="outline" size="sm" className="shrink-0 gap-2">
            <Link to="/contributions" onClick={onClose}>
              Contributions
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
