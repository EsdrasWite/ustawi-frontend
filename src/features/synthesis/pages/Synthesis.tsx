import { useCan } from "@/lib/access";
import { useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import { useFinancials } from "@/lib/finance";
import { useStore, formatMoney, useActiveYear, useYearMembers } from "@/lib/store";
import { memberContributionsForPeriod } from "@/lib/contributions";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAppSettings } from "@/lib/app-settings";
import { periodNouns, periodKeyForDate } from "@/lib/periods";
import { usePeriods } from "@/lib/finance";
import { useYearExpenses } from "@/lib/store";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileBarChart, ArrowRightLeft, ArrowRight } from "lucide-react";
import { carryRecap, formatCarryRate } from "@/lib/fiscal-years";
import { createSynthesisExport, deliverSynthesisExport, createPeriodReportPdf } from "@/lib/synthesis-exports";

const Synthesis = () => {
  const canExport = useCan("exports");
  const { synthesis, opening } = useFinancials();
  const currency = useStore((s) => s.currency);
  const setupStatus = useStore((s) => s.setupStatus);
  const configuredFrequency = useAppSettings((s) => s.frequency);
  const frequency = setupStatus === "configured" ? configuredFrequency : "Mensuel";
  const periodTitle = { Mensuel: "Mois", Hebdomadaire: "Semaine", Journalier: "Jour" }[frequency];
  const activeYear = useActiveYear();
  const associationName = useStore((s) => s.setupConfig?.association?.name ?? "Association");
  const logo = useAppSettings((s) => s.logo ?? "");
  const carry = carryRecap(activeYear, currency);
  const [exp, setExp] = useState<{ busy: boolean; filename: string; blob?: Blob } | null>(null);

  const prepareExport = async (format: "xlsx" | "pdf") => {
    const filename = `kassa-synthese-${new Date().toISOString().slice(0, 10)}.${format}`;
    setExp({ busy: true, filename });
    try {
      const blob = await createSynthesisExport({ rows: synthesis, opening, currency, periodLabel: periodTitle, yearName: activeYear?.name, associationName, logo }, format);
      setExp({ busy: false, filename, blob });
    } catch {
      setExp(null); toast.error("L’export a échoué. Veuillez réessayer.");
    }
  };
  const periods = usePeriods();
  const yearExpenses = useYearExpenses();
  const yearMembers = useYearMembers();
  const contributions = useStore((s) => s.contributions);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const openReport = () => setRange({ from: synthesis[0]?.monthKey ?? "", to: synthesis[synthesis.length - 1]?.monthKey ?? "" });
  const prepareReport = async () => {
    if (!range) return;
    const keys = synthesis.map((r) => r.monthKey);
    let a = keys.indexOf(range.from), b = keys.indexOf(range.to);
    if (a < 0 || b < 0) return;
    if (a > b) [a, b] = [b, a];
    const rows = synthesis.slice(a, b + 1);
    const inRange = new Set(rows.map((r) => r.monthKey));
    const expenses = yearExpenses
      .filter((e) => !e.cancelled && inRange.has(periodKeyForDate(periods, e.date) ?? ""))
      .sort((x, y) => x.date.localeCompare(y.date));
    setRange(null);
    const filename = `kassa-rapport-${new Date().toISOString().slice(0, 10)}.pdf`;
    setExp({ busy: true, filename });
    try {
      const memberContributions = memberContributionsForPeriod(yearMembers, contributions, [...inRange]);
      const blob = await createPeriodReportPdf({ rows, expenses, memberContributions, currency, periodLabel: periodTitle, yearName: activeYear?.name, associationName, logo });
      setExp({ busy: false, filename, blob });
    } catch { setExp(null); toast.error("Le rapport n’a pas pu être généré."); }
  };
  const download = async () => {
    if (!exp?.blob) return;
    try { await deliverSynthesisExport(exp.blob, exp.filename); } catch { toast.error("Impossible de télécharger le fichier."); }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Synthèse financière"
        description={`Vue cumulée ${periodNouns[frequency].per.toLowerCase()} des contributions, dépenses et solde.`}
        action={
          canExport ? <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={Boolean(exp?.busy) || synthesis.length === 0}><Download className="size-4" />Exporter</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void prepareExport("xlsx")}><FileSpreadsheet className="size-4 mr-2" />Excel (.xlsx)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void prepareExport("pdf")}><FileText className="size-4 mr-2" />PDF (.pdf)</DropdownMenuItem>
              <DropdownMenuItem onSelect={openReport}><FileBarChart className="size-4 mr-2" />Rapport PDF par période…</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu> : undefined
        }
      />

      {carry && (
        <div className="glass-card px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <div className="flex items-center gap-2 font-semibold text-info"><ArrowRightLeft className="size-4" />Report de solde</div>
            <span className="text-muted-foreground">Solde final — {carry.fromYearName}</span>
            <span className="font-mono tabular">{formatMoney(carry.fromAmount, carry.fromCurrency)}</span>
            <ArrowRight className="size-3.5 text-muted-foreground" />
            <span className="font-mono tabular font-semibold">{formatMoney(carry.toAmount, carry.toCurrency)}</span>
            {carry.rate && (
              <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">Taux : {formatCarryRate(carry.rate, carry.fromCurrency, carry.toCurrency)}</span>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {carry.converted
              ? "Solde d'ouverture obtenu en convertissant le solde final de l'exercice précédent au taux saisi à l'ouverture."
              : "Solde d'ouverture repris du solde final de l'exercice précédent, sans conversion."}
          </p>
        </div>
      )}

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-muted/50">
              <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-5 py-3 font-semibold">{periodTitle}</th>
                <th className="px-5 py-3 font-semibold text-right">Solde à l'ouverture</th>
                <th className="px-5 py-3 font-semibold text-right">Contributions</th>
                <th className="px-5 py-3 font-semibold text-right">Cumul contributions</th>
                <th className="px-5 py-3 font-semibold text-right">Dépenses</th>
                <th className="px-5 py-3 font-semibold text-right">Cumul dépenses</th>
                <th className="px-5 py-3 font-semibold text-right">Solde cumulé</th>
              </tr>
            </thead>
            <tbody>
              {synthesis.map((row, i) => (
                <tr key={row.monthKey} className="border-t border-border/60 hover:bg-muted/20">
                  <td className="px-5 py-3 font-medium">{row.long}</td>
                  <td className="px-5 py-3 text-right font-mono tabular text-info">
                    {i === 0 ? formatMoney(opening, currency) : "—"}
                  </td>
                  <td className={cn("px-5 py-3 text-right font-mono tabular",
                    row.contrib > 0 ? "text-success" : "text-muted-foreground/60")}>
                    {row.contrib > 0 ? formatMoney(row.contrib, currency) : "—"}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular">
                    {formatMoney(row.cumContrib, currency)}
                  </td>
                  <td className={cn("px-5 py-3 text-right font-mono tabular",
                    row.expense > 0 ? "text-destructive" : "text-muted-foreground/60")}>
                    {row.expense > 0 ? `-${formatMoney(row.expense, currency)}` : "—"}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular text-destructive/80">
                    {row.cumExpense > 0 ? `-${formatMoney(row.cumExpense, currency)}` : "—"}
                  </td>
                  <td className={cn("px-5 py-3 text-right font-mono font-bold tabular",
                    row.balance >= 0 ? "text-primary" : "text-destructive")}>
                    {formatMoney(row.balance, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {range && (
        <Dialog open onOpenChange={(o) => { if (!o) setRange(null); }}>
          <DialogContent className="w-[calc(100%-2rem)] rounded-lg">
            <DialogHeader><DialogTitle>Rapport PDF par période</DialogTitle><DialogDescription>Contributions, dépenses et solde sur la période choisie.</DialogDescription></DialogHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
              {(["from", "to"] as const).map((k) => (
                <div key={k} className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">{k === "from" ? "Du" : "Au"}</span>
                  <Select value={range[k]} onValueChange={(v) => setRange({ ...range, [k]: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{synthesis.map((r) => <SelectItem key={r.monthKey} value={r.monthKey}>{r.long}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            <DialogFooter className="gap-2"><Button variant="outline" onClick={() => setRange(null)}>Annuler</Button><Button onClick={() => void prepareReport()}><FileBarChart className="size-4" />Générer le rapport</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {exp && (
        <Dialog open onOpenChange={(o) => { if (!o && !exp.busy) setExp(null); }}>
          <DialogContent className="w-[calc(100%-2rem)] rounded-lg">
            <DialogHeader><DialogTitle>Exporter la synthèse financière</DialogTitle><DialogDescription>{activeYear?.name ?? "Exercice en cours"} · {synthesis.length} période(s)</DialogDescription></DialogHeader>
            <div className="flex items-center gap-3 py-5">{exp.busy ? <Loader2 className="size-8 animate-spin text-primary" /> : <FileCheck2 className="size-8 text-success" />}<span className="text-sm break-all">{exp.busy ? "Préparation du fichier…" : exp.filename}</span></div>
            <DialogFooter className="gap-2"><Button variant="outline" disabled={exp.busy} onClick={() => setExp(null)}>Fermer</Button><Button disabled={exp.busy} onClick={() => void download()}><Download className="size-4" />Télécharger</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default Synthesis;
