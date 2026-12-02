import { useCan } from "@/lib/access";
import { useState } from "react";
import { usePeriods } from "@/lib/finance";
import { useStore, formatMoney } from "@/lib/store";
import { useAppSettings, expectedAmountFor } from "@/lib/app-settings";
import { memberContributionHistory } from "@/lib/member-contribution-history";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { Download, FileDown, Loader2, Wallet } from "lucide-react";

export function MemberContributionHistory({ memberId, yearName, currency, bordered = true }: { memberId: string; yearName: string; currency: string; bordered?: boolean }) {
  const canExport = useCan("exports");
  const periods = usePeriods();
  const contributions = useStore(state => state.contributions);
  const settings = useAppSettings();
  const memberName = useStore(state => state.members.find(member => member.id === memberId)?.name ?? "Membre");
  const associationName = useStore(state => state.setupConfig?.association?.name ?? "Association");
  const logo = settings.logo ?? "";
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState<{ blob: Blob; signature: string } | null>(null);
  const [from, setFrom] = useState(periods[0]?.key ?? "");
  const [to, setTo] = useState(periods.at(-1)?.key ?? "");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "partial" | "empty">("all");
  const { rows } = memberContributionHistory(periods, contributions[memberId] ?? {}, from, to, key => expectedAmountFor(key, settings));
  const visibleRows = statusFilter === "all" ? rows : rows.filter(row => statusFilter === "paid" ? row.status === "paid" || row.status === "over" : row.status === statusFilter);
  const total = visibleRows.reduce((sum, row) => sum + row.amount, 0);
  const signature = JSON.stringify({ visibleRows, total, memberName, yearName, currency, associationName, logo });
  const ready = prepared?.signature === signature;
  async function exportPdf() {
    setBusy(true);
    try {
      const { createMemberHistoryPdf, deliverMemberHistoryPdf } = await import("@/lib/member-history-export");
      if (ready && prepared) {
        const name = memberName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 70);
        await deliverMemberHistoryPdf(prepared.blob, `Kassa-cotisations-${name}-${visibleRows[0]?.key}-${visibleRows.at(-1)?.key}.pdf`);
      } else {
        const blob = await createMemberHistoryPdf({ rows: visibleRows, total, memberName, yearName, currency, associationName, logo });
        setPrepared({ blob, signature });
        toast.success("PDF prêt à télécharger.");
      }
    } catch {
      toast.error("Impossible d’exporter l’historique. Veuillez réessayer.");
    } finally { setBusy(false); }
  }
  const labels = { empty: "Impayé", partial: "Partiel", paid: "Payé", over: "Payé" };
  const tones = { empty: "text-destructive bg-destructive/10", partial: "text-warning bg-warning/10", paid: "text-success bg-success/10", over: "text-success bg-success/10" };
  return <section className={bordered ? "border-t border-border pt-4 pb-1" : "pb-1"} aria-label="Historique des cotisations">
    <div className="flex flex-wrap items-center justify-between gap-2 mb-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><Wallet className="size-4 text-muted-foreground" />Historique des cotisations</h3><div className="flex items-center gap-2 min-w-0"><span className="text-xs text-muted-foreground break-words">{yearName}</span>{canExport && <Tooltip><TooltipTrigger asChild><Button variant="outline" size="icon" className="size-8 shrink-0" disabled={busy || !visibleRows.length} onClick={exportPdf} aria-label={ready ? "Télécharger le PDF" : "Exporter l’historique en PDF"}>{busy ? <Loader2 className="size-4 animate-spin" /> : ready ? <Download className="size-4" /> : <FileDown className="size-4" />}</Button></TooltipTrigger><TooltipContent>{ready ? "Télécharger le PDF" : "Exporter l’historique en PDF"}</TooltipContent></Tooltip>}</div></div>
    <div className="grid grid-cols-2 gap-3 mb-4">
      {([{ label: "Du", value: from, change: setFrom }, { label: "Au", value: to, change: setTo }]).map(field => <div key={field.label} className="min-w-0"><span className="block text-xs text-muted-foreground mb-1.5">{field.label}</span><Select value={field.value} onValueChange={field.change}><SelectTrigger aria-label={`${field.label} — cotisations`} className="w-full text-xs"><SelectValue /></SelectTrigger><SelectContent>{periods.map(period => <SelectItem key={period.key} value={period.key}>{period.long}</SelectItem>)}</SelectContent></Select></div>)}
    </div>
    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3"><span className="text-xs text-muted-foreground">Total versé sur la période</span><span className="text-xl font-display font-semibold text-success break-words" aria-live="polite">{formatMoney(total, currency)}</span></div>
    <div className="flex flex-wrap gap-1.5 pb-4" role="group" aria-label="Filtrer par statut">
      {([{ key: "all", label: "Tous" }, { key: "paid", label: "Payé" }, { key: "partial", label: "Partiel" }, { key: "empty", label: "Impayé" }] as const).map(option => <button key={option.key} type="button" onClick={() => setStatusFilter(option.key)} aria-pressed={statusFilter === option.key} className={`rounded-full border px-3 py-1 text-xs transition-colors ${statusFilter === option.key ? "border-primary bg-primary/15 text-primary font-medium" : "border-border text-muted-foreground hover:border-primary/50"}`}>{option.label}</button>)}
    </div>
    <table className="w-full table-fixed text-xs"><thead><tr className="border-b border-border text-muted-foreground"><th className="text-left font-medium py-2">Période</th><th className="w-20 text-center font-medium py-2">Statut</th><th className="w-24 text-right font-medium py-2">Versé</th></tr></thead><tbody>{visibleRows.map(row => <tr key={row.key} className="border-b border-border/50"><td className="py-3 pr-2 break-words">{row.long}</td><td className="py-3 text-center"><span className={`inline-block rounded px-1.5 py-1 ${tones[row.status]}`}>{labels[row.status]}</span></td><td className="py-3 text-right tabular break-words">{formatMoney(row.amount, currency)}</td></tr>)}</tbody></table>
    {!visibleRows.length && <p className="text-xs text-muted-foreground py-4">{rows.length ? "Aucune période avec ce statut." : "Aucune période disponible."}</p>}
  </section>;
}