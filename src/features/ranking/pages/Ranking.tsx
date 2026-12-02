import { useCan } from "@/lib/access";
import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2, FileCheck2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { useFinancials } from "@/lib/finance";
import { useStore, formatMoney, useActiveYear, useYearMembers } from "@/lib/store";
import { MemberDetailsDialog } from "@/components/members/MemberDetailsDialog";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Trophy, Medal } from "lucide-react";
import { cn } from "@/lib/utils";
import { createRankingExport, deliverRankingExport } from "@/lib/ranking-exports";

const Ranking = () => {
  const canExport = useCan("exports");
  const { ranking } = useFinancials();
  const currency = useStore((s) => s.currency);
  const activeYear = useActiveYear();
  const max = ranking[0]?.total || 0;
  const yearMembers = useYearMembers();
  const [detailId, setDetailId] = useState<string | null>(null);
  const detailMember = yearMembers.find((m) => m.id === detailId);
  const [exp, setExp] = useState<{ busy: boolean; filename: string; blob?: Blob } | null>(null);

  const prepareExport = async (format: "xlsx" | "pdf") => {
    const filename = `kassa-classement-${new Date().toISOString().slice(0, 10)}.${format}`;
    setExp({ busy: true, filename });
    try {
      const blob = await createRankingExport(
        { rows: ranking.map((m) => ({ rank: m.rank, name: m.name, total: m.total })), currency, yearName: activeYear?.name },
        format
      );
      setExp({ busy: false, filename, blob });
    } catch {
      setExp(null); toast.error("L’export a échoué. Veuillez réessayer.");
    }
  };
  const download = async () => {
    if (!exp?.blob) return;
    try { await deliverRankingExport(exp.blob, exp.filename); } catch { toast.error("Impossible de télécharger le fichier."); }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Classement"
        description="Classement des membres par contribution totale (égalités gérées)."
        action={
          canExport ? <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={Boolean(exp?.busy) || ranking.length === 0}><Download className="size-4" />Exporter</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void prepareExport("xlsx")}><FileSpreadsheet className="size-4 mr-2" />Excel (.xlsx)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void prepareExport("pdf")}><FileText className="size-4 mr-2" />PDF (.pdf)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu> : undefined
        }
      />

      {ranking.length === 0 ? (
        <div className="glass-card p-12 text-center text-muted-foreground">
          Aucun membre à classer.
        </div>
      ) : (
        <div className="space-y-3">
          {ranking.map((m) => (
            <div
              key={m.id}
              role="button"
              tabIndex={0}
              title="Voir l’historique de paiement"
              onClick={() => setDetailId(m.id)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetailId(m.id); } }}
              className={cn(
                "glass-card p-4 flex items-center gap-4 cursor-pointer transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                m.rank === 1 && "border-primary/40 shadow-glow"
              )}
            >
              <div
                className={cn(
                  "size-12 rounded-2xl flex items-center justify-center font-display font-bold text-lg shrink-0",
                  m.rank === 1 ? "bg-gradient-primary text-primary-foreground" :
                  m.rank === 2 ? "bg-secondary text-secondary-foreground" :
                  m.rank === 3 ? "bg-warning/20 text-warning" :
                  "bg-muted text-muted-foreground"
                )}
              >
                {m.rank <= 3 ? (
                  <Medal className={cn("size-5", m.rank === 1 && "text-primary-foreground")} />
                ) : (
                  m.rank
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-display font-semibold truncate">
                    <span className="text-muted-foreground text-sm mr-2">#{m.rank}</span>
                    {m.name}
                  </p>
                  <p className="font-mono font-bold tabular shrink-0">{formatMoney(m.total, currency)}</p>
                </div>
                <div className="h-2 bg-muted rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-gradient-primary rounded-full transition-all duration-500"
                    style={{ width: `${max ? (m.total / max) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {detailMember && (
        <MemberDetailsDialog member={detailMember} yearName={activeYear?.name ?? ""} currency={currency} historyOnly onClose={() => setDetailId(null)} />
      )}
      {exp && (
        <Dialog open onOpenChange={(o) => { if (!o && !exp.busy) setExp(null); }}>
          <DialogContent className="w-[calc(100%-2rem)] rounded-lg">
            <DialogHeader><DialogTitle>Exporter le classement</DialogTitle><DialogDescription>{activeYear?.name ?? "Exercice en cours"} · {ranking.length} membre(s) classé(s)</DialogDescription></DialogHeader>
            <div className="flex items-center gap-3 py-5">{exp.busy ? <Loader2 className="size-8 animate-spin text-primary" /> : <FileCheck2 className="size-8 text-success" />}<span className="text-sm break-all">{exp.busy ? "Préparation du fichier…" : exp.filename}</span></div>
            <DialogFooter className="gap-2"><Button variant="outline" disabled={exp.busy} onClick={() => setExp(null)}>Fermer</Button><Button disabled={exp.busy} onClick={() => void download()}><Download className="size-4" />Télécharger</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default Ranking;
