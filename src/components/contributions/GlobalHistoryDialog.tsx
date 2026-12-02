import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { formatMoney } from "@/lib/store";
import { PaymentEntry } from "@/lib/payment-log";
import { PAYMENT_METHODS, PaymentMethod, methodTotals } from "@/lib/payment-methods";
import { MethodBadge, MethodLogo } from "./MethodBadge";
import { cn } from "@/lib/utils";
import imgAll from "@/assets/pay-all.jpg";
import imgCash from "@/assets/pay-cash.jpg";
import imgMobile from "@/assets/pay-mobile.jpg";

const BG: Record<string, string> = { all: imgAll, cash: imgCash, mobile: imgMobile };

type Row = PaymentEntry & { memberName: string };
type Tab = "all" | "cash" | "mobile";

export function GlobalHistoryDialog({ rows, periodLabel, currency, onClose }: {
  rows: Row[]; periodLabel: (k: string) => string; currency: string; onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("all");
  const [sub, setSub] = useState<PaymentMethod | null>(null);
  const [q, setQ] = useState("");
  const totals = useMemo(() => methodTotals(rows), [rows]);
  const fmt = (d?: string) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");

  const shown = rows
    .filter((r) => {
      const m = PAYMENT_METHODS.find((x) => x.id === (r.method ?? "cash")) ?? PAYMENT_METHODS[0];
      if (tab !== "all" && m.group !== tab) return false;
      if (sub && m.id !== sub) return false;
      const s = q.trim().toLowerCase();
      return !s || [r.memberName, r.agent, r.reference ?? ""].some((v) => v.toLowerCase().includes(s));
    })
    .sort((a, b) => (b.at || "").localeCompare(a.at || ""));

  const tabs: { id: Tab; label: string; t: { amount: number; count: number } }[] = [
    { id: "all", label: "Tous", t: totals.all },
    { id: "cash", label: "Cash", t: totals.cash },
    { id: "mobile", label: "Mobile Money", t: totals.mobile },
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[90dvh] w-[calc(100%-1rem)] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Historique des paiements</DialogTitle>
          <DialogDescription>Tous les encaissements de l'exercice, classés par mode de paiement.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2" role="tablist">
          {tabs.map((x) => (
            <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => { setTab(x.id); setSub(null); }}
              className={cn("relative overflow-hidden rounded-lg border p-2.5 text-left transition-colors", tab === x.id ? "border-primary ring-1 ring-primary" : "border-border hover:border-primary/50")}>
              <img src={BG[x.id]} alt="" aria-hidden loading="lazy" className="absolute inset-0 size-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/40" aria-hidden />
              <span className="relative block">
              <p className="text-xs text-muted-foreground">{x.label}</p>
              <p className="font-mono font-semibold text-sm">{formatMoney(x.t.amount, currency)}</p>
              <p className="text-[11px] text-muted-foreground">{x.t.count} paiement{x.t.count > 1 ? "s" : ""}</p>
              </span>
            </button>
          ))}
        </div>

        {tab === "mobile" && (
          <div className="flex flex-wrap gap-2">
            {PAYMENT_METHODS.filter((m) => m.group === "mobile").map((m) => (
              <button key={m.id} onClick={() => setSub(sub === m.id ? null : m.id)}
                className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs", sub === m.id ? "border-primary bg-primary/10" : "border-border hover:bg-muted/50")}>
                <MethodLogo method={m.id} />{m.label}
                <span className="font-mono">{formatMoney(totals.byMethod[m.id]?.amount ?? 0, currency)}</span>
              </button>
            ))}
          </div>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Rechercher un membre, un agent, une référence…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {shown.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Aucun paiement pour ce filtre.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {shown.map((r) => (
                <li key={r.id} className={cn("flex items-start justify-between gap-3 px-3 py-2.5 text-sm", r.cancelled && "bg-destructive/5")}>
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium truncate">{r.memberName} <span className="text-muted-foreground font-normal">· {periodLabel(r.key)}</span></p>
                    <div className="flex flex-wrap items-center gap-2">
                      <MethodBadge method={r.method} />
                      {r.reference && <span className="text-xs text-muted-foreground">Réf. {r.reference}</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">Validé par {r.agent || "agent inconnu"} le {fmt(r.at)}</p>
                    {r.cancelled && <p className="text-xs text-destructive">Annulé · Motif : {r.reason}</p>}
                  </div>
                  <span className={cn("font-mono tabular shrink-0", r.cancelled ? "line-through text-muted-foreground" : "text-success font-semibold")}>{formatMoney(r.amount, currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
