import { useEffect, useState } from "react";
import { Info, LockKeyhole, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FrenchDateInput } from "@/components/FrenchDateInput";
import { toast } from "@/hooks/use-toast";
import { formatMoney, useActiveYear, useStore } from "@/lib/store";
import { formatDisplayDate as fr } from "@/lib/display-prefs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { yearTotals } from "@/lib/fiscal-years";
import { Field, Group, Status } from "./SettingsControls";
import type { SettingsSectionProps } from "./FinancialSettings";

export function FinancialYearSettings({ log }: SettingsSectionProps) {
  const year = useActiveYear();
  const years = useStore((s) => s.fiscalYears);
  const currency = useStore((s) => s.currency);
  const contributions = useStore((s) => s.contributions);
  const expenses = useStore((s) => s.expenses);
  const [start, setStart] = useState(year?.start ?? "");
  const [end, setEnd] = useState(year?.end ?? "");
  const [error, setError] = useState("");
  const [closing, setClosing] = useState(false);
  const [password, setPassword] = useState("");
  const [pwError, setPwError] = useState("");
  useEffect(() => { setStart(year?.start ?? ""); setEnd(year?.end ?? ""); setError(""); }, [year?.id, year?.start, year?.end]);
  if (!year) return <Group title="Exercice en cours"><p className="text-sm text-muted-foreground">Aucun exercice financier.</p></Group>;
  const open = year.status === "open";
  const changed = start !== year.start || end !== year.end;
  const saveDates = () => {
    const err = useStore.getState().updateFiscalYearDates(year.id, start, end);
    if (err) return setError(err);
    setError("");
    log?.("Exercice", `Dates de ${year.name} modifiées : du ${fr(start)} au ${fr(end)}.`);
    toast({ title: "Dates de l’exercice mises à jour" });
  };
  const close = () => {
    const s = useStore.getState();
    if (!s.verifyPassword(password)) return setPwError("Mot de passe incorrect");
    s.closeFiscalYear(year.id);
    log?.("Exercice", `Clôture et archivage de ${year.name}.`);
    setClosing(false); setPassword(""); setPwError("");
    toast({ title: "Exercice clôturé", description: `${year.name} est archivé et reste consultable.` });
  };
  const archived = years.filter((y) => y.status === "archived" && y.id !== year.id);
  return <>
    <Group title="Exercice en cours" action={<Status warning={!open}>{open ? "Ouvert" : "Clôturé"}</Status>}>
      <p className="text-sm font-medium mb-4">{year.name}</p>
      <div className="grid sm:grid-cols-2 gap-5">
        <div className="space-y-2"><Label htmlFor="fy-edit-start">Début de l’exercice</Label><FrenchDateInput id="fy-edit-start" value={start} onChange={setStart} disabled={!open} /></div>
        <div className="space-y-2"><Label htmlFor="fy-edit-end">Fin de l’exercice</Label><FrenchDateInput id="fy-edit-end" value={end} onChange={setEnd} disabled={!open} /></div>
        <Field label={`Solde initial (${currency})`} type="text" value={formatMoney(year.opening, currency)} disabled hint="Montant saisi à l’ouverture de l’exercice." onChange={() => undefined} />
      </div>
      <p className="text-xs text-muted-foreground mt-3">Les nouvelles dates doivent couvrir les cotisations et dépenses déjà enregistrées.</p>
      {error && <p role="alert" className="text-sm text-destructive mt-3">{error}</p>}
      {open && <div className="mt-5 flex flex-wrap gap-3">
        <Button type="button" variant="outline" disabled={!changed} onClick={saveDates}><Save />Enregistrer les dates</Button>
        <Button type="button" onClick={() => setClosing(true)}><LockKeyhole />Clôturer l’exercice</Button>
      </div>}
    </Group>
    <Group title="Exercices précédents">
      {archived.length === 0 ? <p className="text-sm text-muted-foreground">Aucun exercice archivé.</p> : archived.map((p) => <div key={p.id} className="flex flex-wrap justify-between gap-4 py-3"><div><p className="font-medium text-sm flex items-center gap-1.5">{p.name}{(() => { const t = yearTotals(p, contributions, expenses); const cur = p.currency ?? currency; return <Tooltip><TooltipTrigger asChild><button type="button" className="text-muted-foreground hover:text-foreground rounded" aria-label={`Récapitulatif de ${p.name}`}><Info className="size-4" /></button></TooltipTrigger><TooltipContent className="text-xs space-y-1 min-w-52">
        <div className="flex justify-between gap-4"><span>Solde initial</span><span className="tabular-nums">{formatMoney(t.opening, cur)}</span></div>
        <div className="flex justify-between gap-4"><span>Contributions</span><span className="tabular-nums text-success">{formatMoney(t.contributions, cur)}</span></div>
        <div className="flex justify-between gap-4"><span>Dépenses</span><span className="tabular-nums text-destructive">{formatMoney(t.expenses, cur)}</span></div>
        <div className="flex justify-between gap-4 border-t border-border pt-1 font-semibold"><span>Solde</span><span className="tabular-nums">{formatMoney(t.balance, cur)}</span></div>
      </TooltipContent></Tooltip>; })()}</p><p className="text-xs text-muted-foreground mt-1">du {fr(p.start)} au {fr(p.end)}</p></div><div className="text-right"><Status warning>Archivé</Status>{p.closing !== undefined && <p className="text-xs text-muted-foreground mt-2">Solde final : {formatMoney(p.closing, p.currency ?? currency)}</p>}</div></div>)}
    </Group>
    <Dialog open={closing} onOpenChange={(o) => { setClosing(o); setPassword(""); setPwError(""); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Clôturer {year.name} ?</DialogTitle><DialogDescription>L’exercice sera archivé : il restera consultable mais ne pourra plus être modifié.</DialogDescription></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); close(); }} className="space-y-3">
          <div className="space-y-2"><Label htmlFor="fy-close-pw">Mot de passe administrateur</Label><Input id="fy-close-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          {pwError && <p role="alert" className="text-sm text-destructive">{pwError}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => setClosing(false)}>Annuler</Button><Button type="submit"><LockKeyhole />Clôturer</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
