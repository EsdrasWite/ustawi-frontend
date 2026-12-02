import { useMemo, useState } from "react";
import { Search, Eye, Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MemberExportDialog } from "@/components/members/MemberDialogs";
import { deliverMemberExport, type MemberExportFormat } from "@/lib/member-exports";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import { filterMembers, getMemberStatus, memberCounts, memberFunctions, memberStatuses, MemberStatus } from "@/lib/members";
import { isYearMember } from "@/lib/fiscal-years";

const statusStyles: Record<MemberStatus, string> = { Actif: "bg-success/10 text-success", Inactif: "bg-muted text-muted-foreground", Suspendu: "bg-warning/10 text-warning" };

export function MemberDirectoryPanel() {
  const members = useStore(s => s.members);
  const years = useStore(s => s.fiscalYears) ?? [];
  const activeYearId = useStore(s => s.activeYearId);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const counts = memberCounts(members);
  const inYear = members.filter(m => isYearMember(m, activeYearId)).length;
  const women = members.filter(m => m.gender === "Féminin").length;
  const men = members.filter(m => m.gender === "Masculin").length;
  const pct = (n: number) => members.length ? Math.round((n / members.length) * 100) : 0;
  const byFunction = memberFunctions.map(f => ({ f, n: members.filter(m => (m.function ?? "Aucune") === f).length }));
  const yearName = (id: string) => years.find((y: { id: string; name: string }) => y.id === id)?.name ?? id;
  const [exportState, setExportState] = useState<{ busy: boolean; count: number; filename: string; blob?: Blob } | null>(null);
  async function prepareExport(format: MemberExportFormat) {
    const snapshot = [...list];
    const filename = `kassa-repertoire-membres-${new Date().toISOString().slice(0, 10)}.${format}`;
    setExportState({ busy: true, count: snapshot.length, filename });
    try {
      const { createMemberExport } = await import("@/lib/member-exports");
      const blob = await createMemberExport(snapshot, format, { search, status: statusFilter, function: "all" }, yearFilter === "all" ? "Tous les exercices" : yearFilter === "none" ? "Sans exercice" : yearName(yearFilter));
      setExportState({ busy: false, count: snapshot.length, filename, blob });
    } catch { setExportState(null); toast.error("L’export a échoué. Veuillez réessayer."); }
  }
  async function downloadExport() {
    if (!exportState?.blob) return;
    try { await deliverMemberExport(exportState.blob, exportState.filename); } catch { toast.error("Impossible de télécharger le fichier."); }
  }
  const [statusFilter, setStatusFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"name" | "status" | "year">("name");
  const list = useMemo(() => {
    const cmp = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true, sensitivity: "base" });
    const years = (m: typeof members[number]) => (m.fiscalYearIds ?? []).map(yearName).join(", ") || "\uffff";
    const base = filterMembers(members, { search, status: statusFilter, function: "all" }).filter(m => yearFilter === "all" || (yearFilter === "none" ? !(m.fiscalYearIds ?? []).length : isYearMember(m, yearFilter)));
    if (sortBy === "name") return base;
    return [...base].sort((a, b) => (sortBy === "status" ? cmp(getMemberStatus(a), getMemberStatus(b)) : cmp(years(a), years(b))) || cmp(a.name, b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, search, sortBy, years, statusFilter, yearFilter]);
  const rows = [
    { label: "Membres enregistrés", value: `${counts.all}` },
    { label: "Statuts", value: `${counts.Actif} actif(s) · ${counts.Inactif} inactif(s) · ${counts.Suspendu} suspendu(s)` },
    { label: "Adhérents à l’exercice en cours", value: `${inYear}` },
    { label: "Genre", value: `${men} homme(s) (${pct(men)} %) · ${women} femme(s) (${pct(women)} %)` },
    { label: "Fonctions", value: byFunction.map(({ f, n }) => `${f} : ${n}`).join(" · ") },
  ];
  return <section className="border border-border rounded-lg bg-card">
    <div className="flex flex-wrap items-start justify-between gap-3 p-5 border-b border-border">
      <div><h3 className="font-medium">Répertoire des membres</h3><p className="text-xs text-muted-foreground mt-1">Informations générales sur tous les membres enregistrés, tous exercices confondus.</p></div>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}><Eye />Voir tous les membres</Button>
    </div>
    <dl className="divide-y divide-border">{rows.map(r => <div key={r.label} className="grid sm:grid-cols-[220px_1fr] gap-1 sm:gap-4 px-5 py-3 text-sm"><dt className="text-muted-foreground">{r.label}</dt><dd className="tabular">{r.value}</dd></div>)}</dl>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-5xl max-h-[85vh] flex flex-col">
      <DialogHeader><div className="flex flex-wrap items-center justify-between gap-2 pr-8"><DialogTitle>Répertoire complet des membres</DialogTitle><DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" variant="outline" disabled={!list.length || Boolean(exportState?.busy)}><Download className="size-4" />Exporter</Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => void prepareExport("xlsx")}><FileSpreadsheet className="size-4 mr-2" />Excel (.xlsx)</DropdownMenuItem><DropdownMenuItem onSelect={() => void prepareExport("pdf")}><FileText className="size-4 mr-2" />PDF (.pdf)</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div><DialogDescription>{list.length} membre(s) affiché(s) sur {members.length} enregistré(s).</DialogDescription></DialogHeader>
      <div className="flex flex-col lg:flex-row gap-2"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Rechercher dans le répertoire" placeholder="Rechercher un membre…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
        <Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger aria-label="Filtrer par statut" className="sm:w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tous les statuts</SelectItem>{memberStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
        <Select value={yearFilter} onValueChange={setYearFilter}><SelectTrigger aria-label="Filtrer par exercice" className="sm:w-52"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tous les exercices</SelectItem>{years.map((y: { id: string; name: string }) => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}<SelectItem value="none">Sans exercice</SelectItem></SelectContent></Select>
      </div>
      <div className="overflow-auto border border-border/60 rounded-lg"><table className="w-full text-sm min-w-[860px]"><thead className="bg-muted/50 sticky top-0"><tr>{["Nom complet", "Genre", "Téléphone", "Email", "Fonction", "Statut", "Exercices"].map(h => <th key={h} className="text-left font-medium text-muted-foreground px-3 py-2">{h}</th>)}</tr></thead><tbody>{list.map(m => { const st = getMemberStatus(m); return <tr key={m.id} className="border-t border-border/60"><td className="px-3 py-3 font-medium">{m.name}</td><td className="px-3 py-3 text-muted-foreground">{m.gender ?? "—"}</td><td className="px-3 py-3 text-muted-foreground">{m.phone || "—"}</td><td className="px-3 py-3 text-muted-foreground break-all">{m.email || "—"}</td><td className="px-3 py-3 text-muted-foreground">{m.function ?? "Aucune"}</td><td className="px-3 py-3"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-md ${statusStyles[st]}`}>{st}</span></td><td className="px-3 py-3"><div className="flex flex-wrap gap-1">{(m.fiscalYearIds ?? []).length ? m.fiscalYearIds!.map(id => <span key={id} className="text-xs px-2 py-0.5 rounded bg-info/10 text-info">{yearName(id)}</span>) : <span className="text-xs text-muted-foreground">—</span>}</div></td></tr>; })}{!list.length && <tr><td colSpan={7} className="text-center py-10 text-muted-foreground">Aucun membre trouvé.</td></tr>}</tbody></table></div>
    </DialogContent></Dialog>
    {exportState && <MemberExportDialog busy={exportState.busy} count={exportState.count} filename={exportState.filename} onClose={() => setExportState(null)} onDownload={() => void downloadExport()} />}
  </section>;
}
