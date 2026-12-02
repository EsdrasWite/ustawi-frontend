import { useCan } from "@/lib/access";
import { ArchivedNotice } from "@/components/fiscal/ArchivedNotice";
import { isActiveYearArchived } from "@/lib/fiscal-years";
import { useMemo, useState } from "react";
import { useStore, useYearMembers, useActiveYear, formatMoney } from "@/lib/store";
import { usePeriods } from "@/lib/finance";
import { periodNouns, sliceKeys, PDF_MAX_COLUMNS, pdfColumnLabel } from "@/lib/periods";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAppSettings, expectedAmountFor } from "@/lib/app-settings";
import { cellStatus, filterMatches, statusCounts, contribFiltersFor, ContribFilter, CellStatus } from "@/lib/contributions";
import { createContributionExport, deliverContributionExport, ContributionExportFormat } from "@/lib/contribution-exports";
import { NewContributionDialog, ContributionRecapDialog, NewContribution, RowChange } from "@/components/contributions/ContributionDialogs";
import { MemberConfirmation } from "@/components/members/MemberDialogs";
import { CellPaymentDialog, MemberHistoryDialog, CancelPaymentDialog } from "@/components/contributions/MemberPaymentDialogs";
import type { PaymentEntry } from "@/lib/payment-log";
import type { PaymentMethod } from "@/lib/payment-methods";
import { GlobalHistoryDialog } from "@/components/contributions/GlobalHistoryDialog";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Check, Download, FileCheck2, FileSpreadsheet, FileText, HandCoins, History, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const statusTextClass: Record<CellStatus, string> = {
  empty: "text-destructive placeholder:text-destructive/60",
  partial: "text-warning font-semibold",
  paid: "text-success font-semibold",
  over: "text-info font-bold",
};

type RowEdit = { memberId: string; draft: Record<string, number>; original: Record<string, number> };

const Contributions = () => {
  const members = useYearMembers();
  const contributions = useStore((s) => s.contributions);
  const setContribution = useStore((s) => s.setContribution);
  const verifyPassword = useStore((s) => s.verifyPassword);
  const paymentLog = useStore((s) => s.paymentLog) ?? {};
  const recordPayment = useStore((s) => s.recordPayment);
  const cancelPayment = useStore((s) => s.cancelPayment);
  const [globalOpen, setGlobalOpen] = useState(false);
  const [toCancel, setToCancel] = useState<null | { memberId: string; entry: PaymentEntry }>(null);
  const { currency, monthlyAmount, history, frequency: configuredFrequency } = useAppSettings();
  const setupStatus = useStore((s) => s.setupStatus);
  const yearArchived = useStore(isActiveYearArchived);
  const canEdit = useCan("contributions");
  const canExport = useCan("exports");
  const canCancel = useCan("cancellations");
  // Without the contributions right, the table behaves as read-only like an archived year.
  const archived = yearArchived || !canEdit;
  const frequency = setupStatus === "configured" ? configuredFrequency : "Mensuel";
  const nouns = periodNouns[frequency];
  const contribFilters = contribFiltersFor(frequency);

  // Exercice financier en cours (paramètres) — seuls ces mois sont affichés.
  const periods = usePeriods();
  const months = useMemo(() => periods.map((p) => p.key), [periods]);
  const byKey = useMemo(() => new Map(periods.map((p) => [p.key, p])), [periods]);
  const labels = { short: (k: string) => byKey.get(k)?.short ?? k, long: (k: string) => byKey.get(k)?.long ?? k, concerned: nouns.concerned, many: nouns.many };
  const expectedFor = (mk: string) => expectedAmountFor(mk.slice(0, 7), { monthlyAmount, history });
  const yearLabel = periods.length ? `${periods[0].start.split("-").reverse().join("/")} → ${periods[periods.length - 1].end.split("-").reverse().join("/")}` : "—";

  const [filter, setFilter] = useState<ContribFilter>("all");
  const [search, setSearch] = useState("");
  const [editRow, setEditRow] = useState<RowEdit | null>(null);
  const [recapOpen, setRecapOpen] = useState(false);
  const [passwordStep, setPasswordStep] = useState<null | { kind: "row" } | { kind: "new"; payload: NewContribution } | { kind: "cell"; memberId: string; key: string; total: number; added: number; method: PaymentMethod; reference: string } | { kind: "cancel"; memberId: string; key: string }>(null);
  const [cellTarget, setCellTarget] = useState<{ memberId: string; key: string } | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const activeYear = useActiveYear();
  const [exp, setExp] = useState<{ busy: boolean; filename: string; blob?: Blob } | null>(null);

  const searchedMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => !q || m.name.toLowerCase().includes(q));
  }, [members, search]);

  const counts = useMemo(
    () => statusCounts(searchedMembers, contributions, months, expectedFor),
    [searchedMembers, contributions, months, monthlyAmount, history]
  );

  const isVisible = (memberId: string, mk: string) =>
    filterMatches(cellStatus(contributions[memberId]?.[mk] || 0, expectedFor(mk)), filter);

  const visibleMembers = useMemo(
    () => searchedMembers.filter((m) => filter === "all" || months.some((mk) => isVisible(m.id, mk))),
    [searchedMembers, months, filter, contributions, monthlyAmount, history]
  );

  const visibleTotalByMember = (id: string) =>
    months.reduce((sum, mk) => (isVisible(id, mk) ? sum + (contributions[id]?.[mk] || 0) : sum), 0);
  const visibleTotalByMonth = (mk: string) =>
    visibleMembers.reduce((sum, m) => (isVisible(m.id, mk) ? sum + (contributions[m.id]?.[mk] || 0) : sum), 0);
  const grandTotal = visibleMembers.reduce((sum, m) => sum + visibleTotalByMember(m.id), 0);

  // ---- Édition par ligne ----
  const startEdit = (memberId: string, mk: string) => {
    if (editRow || archived) return;
    const original: Record<string, number> = {};
    months.forEach((m) => (original[m] = contributions[memberId]?.[m] || 0));
    setEditRow({ memberId, draft: { ...original }, original });
  };
  const rowChanges: RowChange[] = editRow
    ? months
        .filter((mk) => (editRow.draft[mk] || 0) !== (editRow.original[mk] || 0))
        .map((mk) => ({ monthKey: mk, before: editRow.original[mk] || 0, after: editRow.draft[mk] || 0 }))
    : [];
  const rowDelta = rowChanges.reduce((sum, c) => sum + (c.after - c.before), 0);

  const applyRowChanges = () => {
    if (!editRow) return;
    rowChanges.forEach((c) => setContribution(editRow.memberId, c.monthKey, c.after));
    toast.success("Modifications enregistrées", { description: `${rowChanges.length} ${nouns.many} mis à jour pour ${members.find((m) => m.id === editRow.memberId)?.name}.` });
    setEditRow(null); setRecapOpen(false); setPasswordStep(null);
  };

  const applyNewContribution = (payload: NewContribution) => {
    payload.months.forEach((mk) => { const cur = contributions[payload.memberId]?.[mk] || 0; if (cur) setContribution(payload.memberId, mk, 0); recordPayment(payload.memberId, mk, payload.amountPerMonth); });
    window.__lovableEvents?.track?.("project.contribution_payment_recorded", { months_count: payload.months.length });
    toast.success("Paiement enregistré", {
      description: `${formatMoney(payload.amountPerMonth * payload.months.length, currency)} pour ${members.find((m) => m.id === payload.memberId)?.name} (${payload.months.map(labels.short).join(", ")}).`,
    });
    setNewOpen(false); setPasswordStep(null);
  };

  const [range, setRange] = useState<null | { format: ContributionExportFormat; from: string; to: string }>(null);
  const openRange = (format: ContributionExportFormat) => {
    if (!months.length) return;
    const today = new Date().toISOString().slice(0, 10);
    let end = periods.findIndex((p) => p.start <= today && today <= p.end);
    if (end < 0) end = today > periods[periods.length - 1].end ? periods.length - 1 : Math.min(PDF_MAX_COLUMNS, periods.length) - 1;
    const start = format === "pdf" ? Math.max(0, end - PDF_MAX_COLUMNS + 1) : 0;
    setRange({ format, from: months[start], to: format === "pdf" ? months[end] : months[months.length - 1] });
  };
  const rangeKeys = range ? sliceKeys(months, range.from, range.to) : [];
  const rangeTooWide = range?.format === "pdf" && rangeKeys.length > PDF_MAX_COLUMNS;
  const prepareExport = async (format: ContributionExportFormat, keys: string[]) => {
    const p0 = byKey.get(keys[0]), p1 = byKey.get(keys[keys.length - 1]);
    const fr = (d?: string) => d ? d.split("-").reverse().join("/") : "—";
    setRange(null);
    const filename = `kassa-contributions-${new Date().toISOString().slice(0, 10)}.${format}`;
    setExp({ busy: true, filename });
    try {
      const blob = await createContributionExport({
        members: visibleMembers, contributions, months: keys, currency, labelOf: format === "pdf" ? (k: string) => pdfColumnLabel(labels.short(k)) : labels.short,
        periodLabel: `Période : du ${fr(p0?.start)} au ${fr(p1?.end)} (${keys.length} ${keys.length > 1 ? nouns.many : nouns.one})`,
        filterLabel: `Filtre : ${contribFilters.find((f) => f.key === filter)?.label}${search ? ` | Recherche : ${search}` : ""}`,
        yearName: activeYear?.name,
        isVisible,
      }, format);
      setExp({ busy: false, filename, blob });
    } catch {
      setExp(null); toast.error("L’export a échoué. Veuillez réessayer.");
    }
  };
  const download = async () => {
    if (!exp?.blob) return;
    try { await deliverContributionExport(exp.blob, exp.filename); } catch { toast.error("Impossible de télécharger le fichier."); }
  };


  const editingMember = editRow ? members.find((m) => m.id === editRow.memberId) : null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          title={`Contributions (${frequency.toLowerCase()})`}
          description={`Exercice en cours : ${yearLabel}. Montant par ${nouns.one} : ${formatMoney(monthlyAmount, currency)}. Rouge = non payé, orange = partiel, vert = payé.`}
        />
        <div className="flex flex-wrap gap-2 shrink-0">
          {canEdit && <Button onClick={() => setNewOpen(true)} size="sm" className="gap-2" disabled={archived}>
            <HandCoins className="size-4" />Nouvelle contribution ({nouns.one})
          </Button>}
          <Button size="sm" variant="outline" className="size-9 p-0" title="Historique des paiements" aria-label="Historique des paiements" onClick={() => setGlobalOpen(true)}>
            <History className="size-4" />
          </Button>
          {canExport && <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" className="size-9 p-0" title="Exporter" aria-label="Exporter" disabled={Boolean(exp?.busy) || visibleMembers.length === 0}>
                <Download className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => openRange("xlsx")}><FileSpreadsheet className="size-4 mr-2" />Excel (.xlsx)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openRange("pdf")}><FileText className="size-4 mr-2" />PDF (.pdf)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>}
        </div>
      </div>

      {yearArchived && <ArchivedNotice />}

      {/* Filtres + recherche */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtres des contributions">
          {contribFilters.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium border transition-all",
                filter === f.key
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
              )}
            >
              {f.label}
              <span className={cn(
                "px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular",
                filter === f.key ? "bg-primary-foreground/20" : "bg-muted"
              )}>
                {counts[f.key]}
              </span>
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-64">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un membre…" className="pl-9" maxLength={60} />
        </div>
      </div>

      {members.length === 0 ? (
        <div className="glass-card p-12 text-center text-muted-foreground">
          Ajoutez des membres pour commencer à enregistrer les contributions.
        </div>
      ) : visibleMembers.length === 0 ? (
        <div className="glass-card p-12 text-center text-muted-foreground">
          Aucune contribution ne correspond à ce filtre{search ? " et à cette recherche" : ""}.
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-muted/50 sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground sticky left-0 bg-muted/80 backdrop-blur z-20 min-w-[180px]">
                    Membre
                  </th>
                  {months.map((mk) => (
                    <th key={mk} className="px-2 py-3 text-center font-semibold text-xs uppercase tracking-wider text-muted-foreground min-w-[80px]">
                      {labels.short(mk)}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-right font-semibold text-xs uppercase tracking-wider text-primary sticky right-0 min-w-[110px] z-20 bg-muted shadow-[-4px_0_8px_-4px_hsl(var(--background)/0.4)]">
                    <div className="absolute inset-0 bg-primary/10 pointer-events-none" />
                    <span className="relative">Total</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleMembers.map((m) => {
                  const editing = editRow?.memberId === m.id;
                  const dimmed = editRow && !editing;
                  return (
                    <tr
                      key={m.id}
                      className={cn(
                        "border-t border-border/60 transition-all",
                        editing && "bg-primary/5 ring-1 ring-inset ring-primary/30",
                        dimmed && "opacity-40 blur-[1px] pointer-events-none select-none",
                        !editRow && "hover:bg-muted/20"
                      )}
                    >
                      <td className="px-4 py-2 sticky left-0 bg-card z-10 font-medium border-r border-border/60">
                        <div className="flex items-center gap-2">
                          <span className={cn("size-1.5 rounded-full", m.active ? "bg-success" : "bg-muted-foreground/40")} />
                          <button type="button" className="truncate hover:underline hover:text-primary text-left" onClick={() => setHistoryId(m.id)}>{m.name}</button>
                          {editing && <span className="text-[10px] uppercase tracking-wide text-primary font-semibold">Édition</span>}
                        </div>
                      </td>
                      {months.map((mk) => {
                        const value = editing ? editRow.draft[mk] || 0 : contributions[m.id]?.[mk] || 0;
                        const visible = isVisible(m.id, mk);
                        return (
                          <ContribCell
                            key={mk}
                            value={value}
                            expected={expectedFor(mk)}
                            editable={editing}
                            dimmed={!visible}
                            onActivate={() => { if (!archived && !editRow) setCellTarget({ memberId: m.id, key: mk }); }}
                            onChange={(v) => editing && setEditRow({ ...editRow, draft: { ...editRow.draft, [mk]: v } })}
                          />
                        );
                      })}
                      <td className="relative px-3 py-2 text-right font-mono font-semibold tabular sticky right-0 border-l border-border/60 bg-card z-10 shadow-[-4px_0_8px_-4px_hsl(var(--background)/0.4)]">
                        <div className="absolute inset-0 bg-primary/10 pointer-events-none" />
                        <span className="relative">{formatMoney(visibleTotalByMember(m.id), currency)}</span>
                      </td>
                    </tr>
                  );
                })}
                <tr className={cn("border-t-2 border-border bg-muted/40 font-semibold transition-all", editRow && "opacity-40 blur-[1px]")}>
                  <td className="px-4 py-3 sticky left-0 bg-muted z-10 border-r border-border/60">Total / période</td>
                  {months.map((mk) => (
                    <td key={mk} className={cn("px-2 py-3 text-center font-mono tabular text-xs", visibleTotalByMonth(mk) === 0 && "text-muted-foreground/60")}>
                      {visibleTotalByMonth(mk) ? formatMoney(visibleTotalByMonth(mk), currency) : "—"}
                    </td>
                  ))}
                  <td className="relative px-3 py-3 text-right font-mono tabular sticky right-0 border-l border-border/60 text-primary bg-muted z-10 shadow-[-4px_0_8px_-4px_hsl(var(--background)/0.4)]">
                    <div className="absolute inset-0 bg-primary/20 pointer-events-none" />
                    <span className="relative">{formatMoney(grandTotal, currency)}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Barre d'actions de l'édition par ligne */}
      {editRow && editingMember && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur-xl">
          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm min-w-0">
              <p className="font-medium truncate">Édition : {editingMember.name}</p>
              <p className="text-xs text-muted-foreground">
                {rowChanges.length === 0
                  ? "Aucune modification pour le moment."
                  : `${rowChanges.length} ${nouns.one} modifié${rowChanges.length > 1 ? "s" : ""} · variation ${rowDelta >= 0 ? "+" : ""}${formatMoney(rowDelta, currency)}`}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditRow(null)}>
                <X className="size-4" />Annuler
              </Button>
              <Button size="sm" disabled={rowChanges.length === 0} onClick={() => setRecapOpen(true)}>
                <Check className="size-4" />Confirmer
              </Button>
            </div>
          </div>
        </div>
      )}

      {newOpen && (
        <NewContributionDialog
          members={members}
          months={months}
          labels={labels}
          expectedFor={expectedFor}
          currency={currency}
          yearLabel={yearLabel}
          paidFor={(id, k) => contributions[id]?.[k] || 0}
          onClose={() => setNewOpen(false)}
          onSubmit={(payload) => setPasswordStep({ kind: "new", payload })}
        />
      )}

      {recapOpen && editRow && editingMember && (
        <ContributionRecapDialog labels={labels}
          memberName={editingMember.name}
          changes={rowChanges}
          expectedFor={expectedFor}
          currency={currency}
          busy={false}
          onClose={() => setRecapOpen(false)}
          onConfirm={() => { setRecapOpen(false); setPasswordStep({ kind: "row" }); }}
        />
      )}

      {cellTarget && (() => {
        const mem = members.find((x) => x.id === cellTarget.memberId);
        const paid = contributions[cellTarget.memberId]?.[cellTarget.key] || 0;
        return (
          <CellPaymentDialog memberName={mem?.name ?? ""} periodLabel={labels.long(cellTarget.key)} paid={paid}
            expected={expectedFor(cellTarget.key)} currency={currency} onClose={() => setCellTarget(null)}
            onSubmit={(n, method, reference) => { setPasswordStep({ kind: "cell", ...cellTarget, total: paid + n, added: n, method, reference }); setCellTarget(null); }} />
        );
      })()}

      {historyId && members.find((x) => x.id === historyId) && !passwordStep && !toCancel && (
        <MemberHistoryDialog member={members.find((x) => x.id === historyId)!}
          periods={periods} contributions={contributions[historyId] || {}} expectedFor={expectedFor}
          currency={currency} readOnly={archived} log={paymentLog[historyId] || []} onClose={() => setHistoryId(null)}
          onCancelPayment={canCancel ? (entry) => setToCancel({ memberId: historyId, entry }) : undefined} />
      )}

      {globalOpen && (
        <GlobalHistoryDialog currency={currency} periodLabel={labels.long} onClose={() => setGlobalOpen(false)}
          rows={members.flatMap((m) => (paymentLog[m.id] || []).filter((e) => byKey.has(e.key)).map((e) => ({ ...e, memberName: m.name })))} />
      )}

      {toCancel && (
        <CancelPaymentDialog
          label={`${members.find((m) => m.id === toCancel.memberId)?.name} · ${labels.long(toCancel.entry.key)} · ${formatMoney(toCancel.entry.amount, currency)}`}
          verify={verifyPassword} onClose={() => setToCancel(null)}
          onConfirm={(reason) => {
            cancelPayment(toCancel.memberId, toCancel.entry, reason);
            toast.success("Paiement annulé", { description: `Motif : ${reason}` });
            setToCancel(null);
          }} />
      )}

      {passwordStep && (
        <MemberConfirmation
          title="Confirmer l'enregistrement"
          name={passwordStep.kind === "cell"
            ? `Paiement de ${formatMoney(passwordStep.added, currency)} · ${members.find((m) => m.id === passwordStep.memberId)?.name} · ${labels.long(passwordStep.key)}`
            : passwordStep.kind === "cancel"
            ? `Annulation du paiement · ${members.find((m) => m.id === passwordStep.memberId)?.name} · ${labels.long(passwordStep.key)}`
            : passwordStep.kind === "new"
            ? `Paiement de ${formatMoney(passwordStep.payload.amountPerMonth * passwordStep.payload.months.length, currency)} · ${members.find((m) => m.id === passwordStep.payload.memberId)?.name}`
            : `${rowChanges.length} modification${rowChanges.length > 1 ? "s" : ""} · ${editingMember?.name ?? ""}`}
          verify={verifyPassword}
          onClose={() => setPasswordStep(null)}
          onConfirm={() => {
            const st = passwordStep;
            if (st.kind === "new") return applyNewContribution(st.payload);
            if (st.kind === "row") return applyRowChanges();
            const name = members.find((x) => x.id === st.memberId)?.name;
            if (st.kind === "cell") {
              recordPayment(st.memberId, st.key, st.added, st.method, st.reference);
              window.__lovableEvents?.track?.("project.contribution_payment_recorded", { months_count: 1 });
              toast.success("Paiement enregistré", { description: `${formatMoney(st.added, currency)} pour ${name} (${labels.long(st.key)}).` });
            } else {
              setContribution(st.memberId, st.key, 0);
              toast.success("Paiement annulé", { description: `${name} · ${labels.long(st.key)}` });
            }
            setPasswordStep(null);
          }}
        />
      )}

      {range && (
        <Dialog open onOpenChange={(o) => { if (!o) setRange(null); }}>
          <DialogContent className="w-[calc(100%-2rem)] rounded-lg">
            <DialogHeader>
              <DialogTitle>Choisir la période à exporter</DialogTitle>
              <DialogDescription>Export {range.format === "pdf" ? "PDF" : "Excel"} · {activeYear?.name ?? "Exercice en cours"}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["from", "to"] as const).map((k) => (
                <div key={k} className="space-y-2">
                  <Label>{k === "from" ? "Du" : "Au"}</Label>
                  <Select value={range[k]} onValueChange={(v) => setRange({ ...range, [k]: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent className="max-h-72">
                      {periods.map((p) => <SelectItem key={p.key} value={p.key}>{labels.long(p.key)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setRange({ ...range, from: months[0], to: months[Math.min(PDF_MAX_COLUMNS, months.length) - 1] })}>{PDF_MAX_COLUMNS} premiers</Button>
              <Button size="sm" variant="outline" onClick={() => setRange({ ...range, from: months[Math.max(0, months.length - PDF_MAX_COLUMNS)], to: months[months.length - 1] })}>{PDF_MAX_COLUMNS} derniers</Button>
              {range.format === "xlsx" && <Button size="sm" variant="outline" onClick={() => setRange({ ...range, from: months[0], to: months[months.length - 1] })}>Tout l’exercice</Button>}
            </div>
            <p className={cn("text-sm", rangeTooWide ? "text-destructive" : "text-muted-foreground")}>
              {rangeKeys.length} {rangeKeys.length > 1 ? nouns.many : nouns.one} sélectionné(s).
              {rangeTooWide && ` Le PDF est limité à ${PDF_MAX_COLUMNS} colonnes pour rester lisible : réduisez la période ou utilisez Excel.`}
            </p>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setRange(null)}>Annuler</Button>
              <Button disabled={!rangeKeys.length || rangeTooWide} onClick={() => void prepareExport(range.format, rangeKeys)}>Continuer</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {exp && (
        <Dialog open onOpenChange={(o) => { if (!o && !exp.busy) setExp(null); }}>
          <DialogContent className="w-[calc(100%-2rem)] rounded-lg">
            <DialogHeader><DialogTitle>Exporter les contributions</DialogTitle><DialogDescription>{activeYear?.name ?? "Exercice en cours"} · {visibleMembers.length} membre(s)</DialogDescription></DialogHeader>
            <div className="flex items-center gap-3 py-5">{exp.busy ? <Loader2 className="size-8 animate-spin text-primary" /> : <FileCheck2 className="size-8 text-success" />}<span className="text-sm break-all">{exp.busy ? "Préparation du fichier…" : exp.filename}</span></div>
            <DialogFooter className="gap-2"><Button variant="outline" disabled={exp.busy} onClick={() => setExp(null)}>Fermer</Button><Button disabled={exp.busy} onClick={() => void download()}><Download className="size-4" />Télécharger</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

const ContribCell = ({
  value, expected, editable, dimmed, onActivate, onChange,
}: {
  value: number;
  expected: number;
  editable: boolean;
  dimmed: boolean;
  onActivate: () => void;
  onChange: (v: number) => void;
}) => {
  const [local, setLocal] = useState(value ? String(value) : "");
  const [focused, setFocused] = useState(false);
  const status = cellStatus(value, expected);

  return (
    <td className={cn("px-1 py-1 text-center transition-opacity", dimmed && "opacity-30")}>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step={0.01}
        readOnly={!editable}
        value={focused && editable ? local : (value ? String(value) : "")}
        onFocus={(e) => {
          if (!editable) { onActivate(); return; }
          setFocused(true); setLocal(value ? String(value) : ""); e.target.select();
        }}
        onClick={() => { if (!editable) onActivate(); }}
        onChange={(e) => editable && setLocal(e.target.value)}
        onBlur={() => {
          if (!editable) return;
          setFocused(false);
          const n = parseFloat(local);
          onChange(Number.isFinite(n) && n > 0 ? n : 0);
        }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        title={status === "over" ? `Dépassement : attendu ${formatMoney(expected)}` : undefined}
        className={cn(
          "w-full text-center bg-transparent rounded-md py-1.5 px-1 text-xs font-mono tabular outline-none transition-colors",
          editable ? "focus:bg-primary/10 focus:ring-2 focus:ring-primary/40" : "cursor-pointer",
          status === "over" && "ring-1 ring-info/50 bg-info/10",
          statusTextClass[status]
        )}
        placeholder="0"
      />
    </td>
  );
};

export default Contributions;
