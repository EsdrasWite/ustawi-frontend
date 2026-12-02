import { useCan } from "@/lib/access";
import { useState } from "react";
import { ArrowRightLeft, CalendarRange, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { useStore, ensureYears, formatMoney } from "@/lib/store";
import { carryRecap, closingBalance, formatCarryRate, newYearError, newYearOpening, prefixedYearName, yearPrefix } from "@/lib/fiscal-years";
import { FrenchDateInput } from "@/components/FrenchDateInput";
import { setupFrequencies, type SetupFrequency } from "@/lib/setup";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const fr = (d: string) => d.split("-").reverse().join("/");
const dayAfter = (d: string) => new Date(new Date(`${d}T00:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);

export function FiscalYearMenu() {
  const state = useStore();
  const canSettings = useCan("fiscalYears");
  const years = ensureYears(state);
  const active = years.find((y) => y.id === state.activeYearId) ?? years.find((y) => y.status === "open") ?? years[0];
  const latest = [...years].sort((a, b) => a.end.localeCompare(b.end)).at(-1);
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [carry, setCarry] = useState(true);
  const [opening, setOpening] = useState("0");
  const [keepMembers, setKeepMembers] = useState(true);
  const [frequency, setFrequency] = useState<SetupFrequency>("Mensuel");
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("CDF");
  const [rate, setRate] = useState("");
  const minStart = `${new Date().getFullYear()}-01-01`;
  if (!active || !latest) return null;
  const closing = closingBalance(latest, state.contributions, state.expenses);

  const openDialog = () => {
    const s = dayAfter(latest.end);
    setStart(s); setEnd(`${Number(s.slice(0, 4)) + (s.slice(5) === "01-01" ? 0 : 1)}-${s.slice(5) === "01-01" ? "12-31" : latest.end.slice(5)}`);
    setName(""); setPassword(""); setError(undefined); setCarry(true); setOpening("0"); setKeepMembers(true);
    setFrequency(state.setupConfig?.contribution.frequency ?? "Mensuel"); setAmount(String(state.setupConfig?.contribution.amount ?? "")); setCurrency(state.setupConfig?.association.currency ?? "CDF"); setRate("");
    setOpen(true);
  };
  const submit = () => {
    const err = newYearError(years, start, end);
    if (err) return setError(err === "La fin doit être après le début" ? "La date de fin doit être postérieure à la date de début." : err);
    const amt = Number(amount);
    if (!(amt > 0)) return setError("Le montant de cotisation doit être supérieur à 0");
    if (!carry && !(Number(opening) >= 0)) return setError("Solde d'ouverture invalide");
    const switching = carry && currency !== state.currency;
    if (switching && !(Number(rate) > 0)) return setError("Taux de change invalide");
    if (!state.verifyPassword(password)) return setError("Mot de passe incorrect");
    const o = { name: prefixedYearName(name), carryBalance: carry, opening: Number(opening), keepMembers, amount: amt, frequency, currency, rate: switching ? Number(rate) : undefined };
    state.createFiscalYear(start, end, o);
    setOpen(false);
    toast.success("Nouvel exercice ouvert", { description: `Solde d'ouverture : ${formatMoney(newYearOpening(closing, o), currency)} · ${currency}${keepMembers ? "" : " · sans membre"}` });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2" aria-label="Exercice financier">
            <CalendarRange className="size-4" /><span className="hidden md:inline">{active.name}</span>
            {active.status === "archived" && <span className="hidden md:inline text-xs text-muted-foreground">(archivé)</span>}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72 bg-popover border-border">
          <DropdownMenuLabel>Exercices financiers</DropdownMenuLabel><DropdownMenuSeparator className="bg-border" />
          {[...years].reverse().map((y) => (
            <DropdownMenuItem key={y.id} onClick={() => state.selectFiscalYear(y.id)} className="flex items-start gap-2 py-2">
              <Check className={`size-4 mt-0.5 ${y.id === active.id ? "opacity-100" : "opacity-0"}`} />
              <div className="flex-1"><p className="text-sm font-medium">{y.name} <span className="text-xs text-muted-foreground">· {y.status === "open" ? "En cours" : "Archivé"}</span></p>
                <p className="text-xs text-muted-foreground">du {fr(y.start)} au {fr(y.end)}</p>
                {(() => {
                  const r = carryRecap(y, state.currency);
                  return r ? (
                    <p className="mt-1 flex items-start gap-1 text-xs text-info">
                      <ArrowRightLeft className="mt-0.5 size-3 shrink-0" />
                      <span>Report : {formatMoney(r.fromAmount, r.fromCurrency)} → {formatMoney(r.toAmount, r.toCurrency)}{r.rate ? ` · ${formatCarryRate(r.rate, r.fromCurrency, r.toCurrency)}` : ""}</span>
                    </p>
                  ) : null;
                })()}</div>
            </DropdownMenuItem>
          ))}
          {canSettings && !years.some((y) => y.status === "open") && <><DropdownMenuSeparator className="bg-border" />
          <DropdownMenuItem onClick={openDialog} className="gap-2 text-primary"><Plus className="size-4" />Nouvel exercice</DropdownMenuItem></>}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nouvel exercice financier</DialogTitle>
            <DialogDescription>L'exercice en cours ({latest.name}) sera archivé. Il restera consultable mais ne pourra plus être modifié.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2"><Label htmlFor="fy-name">Nom de l'exercice</Label><div className="flex items-stretch rounded-md border border-input overflow-hidden focus-within:ring-2 focus-within:ring-ring"><span className="flex items-center px-3 bg-muted text-sm text-muted-foreground whitespace-nowrap">{yearPrefix()}</span><Input id="fy-name" maxLength={40} className="border-0 rounded-none focus-visible:ring-0" value={name} onChange={(e) => setName(e.target.value)} placeholder="Suffixe (facultatif)" /></div><p className="text-xs text-muted-foreground">Nom final : {prefixedYearName(name)}</p></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label htmlFor="fy-start">Début</Label><FrenchDateInput id="fy-start" value={start} onChange={setStart} min={minStart} max="2999-12-31" /></div>
            <div className="space-y-2"><Label htmlFor="fy-end">Fin</Label><FrenchDateInput id="fy-end" value={end} onChange={setEnd} min={start || minStart} max="2999-12-31" /></div>
          </div>
          {start && end && (end <= start
            ? <p className="text-sm text-destructive" role="alert">La date de fin doit être postérieure à la date de début.</p>
            : <p className="text-sm text-muted-foreground">Période : du {fr(start)} au {fr(end)}</p>)}
          <div className="space-y-2"><Label>Devise des cotisations et dépenses</Label>
            <Select value={currency} onValueChange={setCurrency}><SelectTrigger aria-label="Devise de l'exercice"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="CDF">Franc congolais · CDF</SelectItem><SelectItem value="USD">Dollar américain · USD</SelectItem></SelectContent></Select>
</div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Échéance de cotisation</Label>
              <Select value={frequency} onValueChange={(v) => setFrequency(v as SetupFrequency)}><SelectTrigger aria-label="Échéance de cotisation"><SelectValue /></SelectTrigger>
                <SelectContent>{setupFrequencies.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="fy-amount">Montant de cotisation ({currency})</Label><Input id="fy-amount" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          </div>
          <div className="rounded-lg border border-border p-3 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div><Label htmlFor="fy-carry">Reconduire le solde final</Label><p className="text-xs text-muted-foreground mt-1">Solde final de {latest.name} : {formatMoney(closing, state.currency)}</p></div>
              <Switch id="fy-carry" checked={carry} onCheckedChange={setCarry} />
            </div>
            {carry && currency !== state.currency && <div className="space-y-2 border-t border-border pt-3">
              <p className="text-xs text-muted-foreground">Le solde est en {state.currency} et le nouvel exercice en {currency} : saisissez le taux de conversion.</p>
              <div className="space-y-2"><Label htmlFor="fy-rate">Taux de change : 1 {state.currency} = ? {currency}</Label><Input id="fy-rate" type="number" min="0" step="any" value={rate} onChange={(e) => setRate(e.target.value)} placeholder={currency === "USD" ? "ex. 0,00036" : "ex. 2800"} /></div>
              {Number(rate) > 0 && <p className="text-xs text-info">Solde d'ouverture converti : {formatMoney(newYearOpening(closing, { carryBalance: true, rate: Number(rate) }), currency)}</p>}
            </div>}
          </div>
          {!carry && <div className="space-y-2"><Label htmlFor="fy-opening">Solde d'ouverture ({currency})</Label><Input id="fy-opening" type="number" min="0" value={opening} onChange={(e) => setOpening(e.target.value)} /></div>}
          <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
            <div><Label htmlFor="fy-members">Reconduire tous les membres</Label><p className="text-xs text-muted-foreground mt-1">{keepMembers ? "Tous les membres de l'exercice en cours adhèrent au nouvel exercice." : "Le nouvel exercice démarre sans membre ; ajoutez-les ensuite depuis le répertoire."}</p></div>
            <Switch id="fy-members" checked={keepMembers} onCheckedChange={setKeepMembers} />
          </div>
          <div className="space-y-2"><Label htmlFor="fy-pass">Mot de passe pour confirmer</Label><Input id="fy-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button><Button onClick={submit} disabled={Boolean(start && end && end <= start)}>Ouvrir l'exercice</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
