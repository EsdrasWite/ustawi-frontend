import { useMemo, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import type { Member } from "@/lib/members";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Add a member to the selected year: enrol someone from the directory, or create a new one. */
export function JoinMemberDialog({ candidates, yearName, onJoin, onCreate, onClose }: { candidates: Member[]; yearName: string; onJoin: (m: Member) => void; onCreate: () => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => candidates.filter((m) => `${m.name} ${m.phone ?? ""} ${m.email ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())), [candidates, q]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Ajouter un membre</DialogTitle><DialogDescription>Inscrire un membre à {yearName}.</DialogDescription></DialogHeader>
        <Tabs defaultValue="directory">
          <TabsList className="grid grid-cols-2 w-full"><TabsTrigger value="directory">Répertoire</TabsTrigger><TabsTrigger value="new">Nouveau membre</TabsTrigger></TabsList>
          <TabsContent value="directory" className="space-y-3">
            <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Rechercher dans le répertoire" placeholder="Rechercher un membre existant…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" /></div>
            <div className="max-h-72 overflow-y-auto divide-y divide-border rounded-md border border-border">
              {list.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0"><p className="text-sm font-medium truncate">{m.name}</p><p className="text-xs text-muted-foreground truncate">{m.phone || m.email || "—"}</p></div>
                  <Button size="sm" onClick={() => onJoin(m)}>Adhérer</Button>
                </div>
              ))}
              {!list.length && <p className="p-4 text-sm text-muted-foreground text-center">{candidates.length ? "Aucun résultat." : "Tous les membres du répertoire sont déjà inscrits."}</p>}
            </div>
          </TabsContent>
          <TabsContent value="new" className="space-y-3">
            <p className="text-sm text-muted-foreground">Le membre n'existe pas encore ? Renseignez ses informations : il sera ajouté au répertoire et inscrit à cet exercice.</p>
            <Button className="w-full" onClick={onCreate}><UserPlus className="size-4" />Renseigner un nouveau membre</Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
