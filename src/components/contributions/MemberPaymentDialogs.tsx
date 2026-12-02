import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/store";
import { cellStatus } from "@/lib/contributions";
import { Member, getMemberStatus } from "@/lib/members";
import { Undo2 } from "lucide-react";
import { PaymentEntry, memberHistory } from "@/lib/payment-log";
import { cn } from "@/lib/utils";
import { PAYMENT_METHODS, PaymentMethod } from "@/lib/payment-methods";
import { MethodBadge, MethodLogo } from "./MethodBadge";

export function CellPaymentDialog({ memberName, periodLabel, paid, expected, currency, onClose, onSubmit }: {
  memberName: string; periodLabel: string; paid: number; expected: number; currency: string;
  onClose: () => void; onSubmit: (amount: number, method: PaymentMethod, reference: string) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const remaining = Math.max(expected - paid, 0);
  const [value, setValue] = useState(remaining ? String(remaining) : "");
  const n = parseFloat(value);
  const valid = Number.isFinite(n) && n > 0;
  const over = valid && n > remaining;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Enregistrer un paiement</DialogTitle>
          <DialogDescription>{memberName} · {periodLabel}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-muted/50 p-2"><p className="text-muted-foreground">Attendu</p><p className="font-mono font-semibold">{formatMoney(expected, currency)}</p></div>
          <div className="rounded-lg bg-success/10 p-2"><p className="text-muted-foreground">Déjà versé</p><p className="font-mono font-semibold text-success">{formatMoney(paid, currency)}</p></div>
          <div className="rounded-lg bg-destructive/10 p-2"><p className="text-muted-foreground">Reste</p><p className="font-mono font-semibold text-destructive">{formatMoney(remaining, currency)}</p></div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="cell-amount">Montant versé</Label>
          <Input id="cell-amount" type="number" inputMode="decimal" min={0} step={0.01} autoFocus disabled={remaining === 0} value={value} onChange={(e) => setValue(e.target.value)} />
          {over && <p className="text-xs text-info">Le montant dépasse le reste dû de {formatMoney(n - remaining, currency)}.</p>}
          {remaining === 0 && <p className="text-xs text-success">Cette période est déjà entièrement payée.</p>}
        </div>
        {remaining > 0 && (
          <div className="space-y-2">
            <Label>Mode de paiement</Label>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button key={m.id} type="button" onClick={() => setMethod(m.id)}
                  className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs", method === m.id ? "border-primary bg-primary/10 font-semibold" : "border-border hover:bg-muted/50")}>
                  <MethodLogo method={m.id} />{m.label}
                </button>
              ))}
            </div>
            {method !== "cash" && (
              <Input placeholder="Référence de transaction (facultatif)" maxLength={60} value={reference} onChange={(e) => setReference(e.target.value)} />
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button disabled={!valid || remaining === 0} onClick={() => onSubmit(n, method, method === "cash" ? "" : reference.trim())}>Valider</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MemberHistoryDialog({ member, periods, contributions, expectedFor, currency, readOnly, log, onClose, onCancelPayment }: {
  member: Member; periods: { key: string; long: string }[]; contributions: Record<string, number>; log: PaymentEntry[];
  expectedFor: (k: string) => number; currency: string; readOnly: boolean;
  onClose: () => void; onCancelPayment?: (entry: PaymentEntry) => void;
}) {
  const total = periods.reduce((s, p) => s + (contributions[p.key] || 0), 0);
  const expected = periods.reduce((s, p) => s + expectedFor(p.key), 0);
  const due = Math.max(expected - total, 0);
  const rate = expected ? Math.round((Math.min(total, expected) / expected) * 100) : 0;
  const rows = memberHistory(periods.map((p) => p.key), contributions, log);
  const longOf = (k: string) => periods.find((p) => p.key === k)?.long ?? k;
  const fmt = (d?: string) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "");
  const badge = { empty: "Non payé", partial: "Partiel", paid: "Payé", over: "Dépassement" } as const;
  const badgeClass = { empty: "text-destructive", partial: "text-warning", paid: "text-success", over: "text-info" } as const;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{member.name}</DialogTitle>
          <DialogDescription>
            {getMemberStatus(member)}{member.function && member.function !== "Aucune" ? ` · ${member.function}` : ""} · membre depuis le {new Date(member.createdAt).toLocaleDateString("fr-FR")}
          </DialogDescription>
        </DialogHeader>
        <div className="text-sm text-muted-foreground space-y-0.5">
          {member.phone && <p>Téléphone : {member.phone}</p>}
          {member.email && <p>Email : {member.email}</p>}
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-success/10 p-2"><p className="text-muted-foreground">Total versé</p><p className="font-mono font-semibold text-success">{formatMoney(total, currency)}</p></div>
          <div className="rounded-lg bg-destructive/10 p-2"><p className="text-muted-foreground">Reste dû</p><p className="font-mono font-semibold text-destructive">{formatMoney(due, currency)}</p></div>
          <div className="rounded-lg bg-info/10 p-2"><p className="text-muted-foreground">Conformité</p><p className="font-mono font-semibold text-info">{rate} %</p></div>
        </div>
        <div>
          <h3 className="text-sm font-semibold mb-2">Historique des paiements</h3>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun paiement sur cet exercice.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {rows.map((r) => {
                const st = cellStatus(contributions[r.key] || 0, expectedFor(r.key));
                return (
                  <li key={r.id} className={cn("flex items-center justify-between gap-2 px-3 py-2 text-sm", r.cancelled && "bg-destructive/5")}>
                    <div className="min-w-0">
                      <p className="truncate">{longOf(r.key)}</p>
                      {r.cancelled
                        ? <p className="text-xs text-destructive">Annulé{r.cancelledBy ? ` par ${r.cancelledBy}` : ""}{r.cancelledAt ? ` le ${fmt(r.cancelledAt)}` : ""} · Motif : {r.reason}</p>
                        : <p className={cn("text-xs", badgeClass[st])}>{badge[st]}</p>}
                      {!r.id.startsWith("legacy-") && <div className="my-0.5"><MethodBadge method={r.method} /></div>}
                      <p className="text-xs text-muted-foreground">Validé par {r.agent || "agent inconnu"}{r.at ? ` le ${fmt(r.at)}` : ""}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={cn("font-mono tabular", r.cancelled && "line-through text-muted-foreground")}>{formatMoney(r.amount, currency)}</span>
                      {!readOnly && onCancelPayment && !r.cancelled && (
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive gap-1" onClick={() => onCancelPayment(r)}>
                          <Undo2 className="size-3.5" />Annuler
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CancelPaymentDialog({ label, verify, onClose, onConfirm }: {
  label: string; verify: (p: string) => boolean; onClose: () => void; onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) return setError("Indiquez le motif de l'annulation.");
    if (!verify(password)) { setPassword(""); return setError("Mot de passe incorrect. Aucune modification effectuée."); }
    onConfirm(reason.trim());
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Annuler le paiement</DialogTitle>
          <DialogDescription>{label}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Motif de l'annulation</Label>
            <Input id="cancel-reason" autoFocus maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cancel-password">Mot de passe de l'utilisateur connecté</Label>
            <Input id="cancel-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Retour</Button>
            <Button type="submit" variant="destructive" disabled={!reason.trim() || !password}>Confirmer l'annulation</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
