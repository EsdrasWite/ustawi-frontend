import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Building2, CalendarRange, Check, ChevronLeft, ChevronRight, Coins, LogOut, PlayCircle, Settings2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/lib/store";
import { FrenchDateInput } from "@/components/FrenchDateInput";
import { formatDisplayDate as toFrDate } from "@/lib/display-prefs";
import { setupFrequencies, setupSteps, stepErrors } from "@/lib/setup";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const icons = [Building2, Coins, CalendarRange];

export default function Setup() {
  const loadDemoSetup = useStore((s) => s.loadDemoSetup);
  const completeSetup = useStore((s) => s.completeSetup);
  const logout = useStore((s) => s.logout);
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<"choice" | "wizard">((location.state as { startWizard?: boolean } | null)?.startWizard ? "wizard" : "choice");
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<boolean[]>([false, false, false]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [data, setData] = useState({
    association: { name: "", description: "", phone: "", currency: "CDF" },
    contribution: { amount: "", frequency: "Mensuel" },
    financial: { start: `${new Date().getFullYear()}-01-01`, end: `${new Date().getFullYear()}-12-31`, opening: "0" },
  });

  const finished = useRef(false);
  const abandon = (reason: "back_to_choice" | "logout" | "page_exit") =>
    window.__lovableEvents?.track?.("project.setup_abandoned", { step: setupSteps[step].key, step_number: step + 1, reason });

  useEffect(() => {
    if (mode !== "wizard") return;
    const onExit = () => { if (!finished.current) abandon("page_exit"); };
    window.addEventListener("pagehide", onExit);
    return () => window.removeEventListener("pagehide", onExit);
  });

  const key = setupSteps[step].key;
  const values = data[key] as Record<string, string>;
  const set = (field: string, v: string) => {
    setData((d) => ({ ...d, [key]: { ...d[key], [field]: v } }));
    setErrors((e) => ({ ...e, [field]: "" }));
  };

  const validate = () => {
    const e = stepErrors(setupSteps[step].schema, values);
    setErrors(e);
    const ok = Object.keys(e).length === 0;
    setDone((d) => d.map((x, i) => (i === step ? ok : x)));
    return ok;
  };

  const next = () => {
    if (!validate()) return;
    window.__lovableEvents?.track?.("project.setup_step_completed", { step: key, step_number: step + 1 });
    if (step < 2) return setStep(step + 1);
    completeSetup({
      association: setupSteps[0].schema.parse(data.association),
      contribution: setupSteps[1].schema.parse(data.contribution),
      financial: setupSteps[2].schema.parse(data.financial),
    } as Parameters<typeof completeSetup>[0]);
    finished.current = true;
    window.__lovableEvents?.track?.("project.setup_completed", { currency: data.association.currency, frequency: data.contribution.frequency });
    toast({ title: "Configuration terminée", description: "Toutes les fonctionnalités sont maintenant disponibles." });
    navigate("/", { replace: true });
  };

  const goTo = (i: number) => {
    if (i <= step || done.slice(0, i).every(Boolean)) setStep(i);
  };

  const field = (name: string, label: string, el: React.ReactNode) => (
    <div className="space-y-2">
      <Label htmlFor={name}>{label} *</Label>
      {el}
      {errors[name] && <p className="text-xs text-destructive">{errors[name]}</p>}
    </div>
  );

  const pills = (name: string, options: readonly string[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {options.map((o) => (
        <button key={o} type="button" onClick={() => set(name, o)}
          className={cn("rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
            values[name] === o ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted")}>
          {o}
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-hero p-4 sm:p-8 flex flex-col items-center">
      <header className="w-full max-w-3xl flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-gradient-primary flex items-center justify-center shadow-glow">
            <Wallet className="size-5 text-primary-foreground" />
          </div>
          <span className="font-display font-bold text-xl">Kassa</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => { if (mode === "wizard") abandon("logout"); logout(); navigate("/login", { replace: true }); }}>
          <LogOut className="size-4" /> Déconnexion
        </Button>
      </header>

      {mode === "choice" ? (
        <div className="w-full max-w-3xl">
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-center">Bienvenue sur Kassa</h1>
          <p className="text-muted-foreground text-center mt-2 mb-8">Choisissez comment démarrer. L'application reste verrouillée jusqu'à ce choix.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <button onClick={() => { window.__lovableEvents?.track?.("project.setup_choice_selected", { choice: "demo" }); loadDemoSetup(); toast({ title: "Démo chargée" }); navigate("/", { replace: true }); }}
              className="text-left bg-card border border-border rounded-2xl p-6 hover:border-primary transition-colors">
              <PlayCircle className="size-8 text-info mb-4" />
              <h2 className="font-display font-semibold text-lg">Charger la démo</h2>
              <p className="text-sm text-muted-foreground mt-1">Explorez l'application avec des membres, cotisations et dépenses fictifs.</p>
            </button>
            <button onClick={() => { window.__lovableEvents?.track?.("project.setup_choice_selected", { choice: "configuration" }); setMode("wizard"); }}
              className="text-left bg-card border border-border rounded-2xl p-6 hover:border-primary transition-colors">
              <Settings2 className="size-8 text-primary mb-4" />
              <h2 className="font-display font-semibold text-lg">Démarrer la configuration</h2>
              <p className="text-sm text-muted-foreground mt-1">Configurez votre association en 3 étapes : association, cotisation, exercice.</p>
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-3xl">
          <ol className="flex items-start mb-8" aria-label="Étapes de configuration">
            {setupSteps.map((s, i) => {
              const Icon = icons[i];
              const state = done[i] && i !== step ? "done" : i === step ? "active" : "todo";
              return (
                <li key={s.key} className="flex-1 flex flex-col items-center relative">
                  {i > 0 && <span className={cn("absolute top-5 right-1/2 w-full h-0.5 -z-0", done[i - 1] ? "bg-primary" : "bg-border")} />}
                  <button type="button" onClick={() => goTo(i)} aria-current={i === step ? "step" : undefined}
                    className={cn("relative z-10 size-10 rounded-full flex items-center justify-center border-2 transition-colors",
                      state === "done" && "bg-primary border-primary text-primary-foreground",
                      state === "active" && "bg-card border-primary text-primary",
                      state === "todo" && "bg-card border-border text-muted-foreground")}>
                    {state === "done" ? <Check className="size-5" /> : <Icon className="size-5" />}
                  </button>
                  <span className={cn("mt-2 text-xs sm:text-sm text-center font-medium", i === step ? "text-foreground" : "text-muted-foreground")}>{s.label}</span>
                  <span className={cn("text-[11px]", done[i] ? "text-primary" : "text-muted-foreground")}>{done[i] ? "Terminée" : "À compléter"}</span>
                </li>
              );
            })}
          </ol>

          <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display font-semibold text-xl">Étape {step + 1} / 3 — {setupSteps[step].label}</h2>
            {key === "association" && (<>
              {field("name", "Nom de l'association", <Input id="name" value={values.name} onChange={(e) => set("name", e.target.value)} />)}
              {field("description", "Description", <Textarea id="description" value={values.description} onChange={(e) => set("description", e.target.value)} />)}
              {field("phone", "Téléphone", <Input id="phone" type="tel" placeholder="+243 ..." value={values.phone} onChange={(e) => set("phone", e.target.value)} />)}
              {field("currency", "Devise", pills("currency", ["CDF", "USD"]))}
            </>)}
            {key === "contribution" && (<>
              {field("amount", `Montant de cotisation (${data.association.currency})`, <Input id="amount" type="number" min={1} value={values.amount} onChange={(e) => set("amount", e.target.value)} />)}
              {field("frequency", "Échéance de cotisation", pills("frequency", setupFrequencies))}
            </>)}
            {key === "financial" && (<>
              <div className="grid sm:grid-cols-2 gap-4">
                {field("start", "Début de l'exercice", <FrenchDateInput id="start" value={values.start} onChange={(start) => set("start", start)} min="1900-01-01" max="2999-12-31" />)}
                {field("end", "Fin de l'exercice", <FrenchDateInput id="end" value={values.end} onChange={(end) => set("end", end)} min={values.start || undefined} max="2999-12-31" />)}
              </div>
              {toFrDate(values.start) && toFrDate(values.end) && <p className="text-sm text-muted-foreground">Période : du {toFrDate(values.start)} au {toFrDate(values.end)}</p>}
              {field("opening", `Solde initial (${data.association.currency})`, <Input id="opening" type="number" min={0} value={values.opening} onChange={(e) => set("opening", e.target.value)} />)}
            </>)}
            <div className="flex justify-between gap-3 pt-2">
              <Button variant="outline" onClick={() => { if (step === 0) { abandon("back_to_choice"); setMode("choice"); } else setStep(step - 1); }}>
                <ChevronLeft className="size-4" /> Retour
              </Button>
              <Button onClick={next}>
                {step < 2 ? <>Suivant <ChevronRight className="size-4" /></> : <>Terminer la configuration <Check className="size-4" /></>}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
