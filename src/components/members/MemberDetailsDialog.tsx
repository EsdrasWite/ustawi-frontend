import { Mail, Phone, Pencil, PauseCircle, UserCheck, UserX, MoreHorizontal, CalendarDays, Wallet, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Member, MemberStatus, getMemberStatus, memberValue } from "@/lib/members";
import { MemberContributionHistory } from "./MemberContributionHistory";
import { formatDisplayDate as toFrDate } from "@/lib/display-prefs";

export const memberStatusStyles: Record<MemberStatus, string> = {
  Actif: "bg-success/10 text-success", Inactif: "bg-muted text-muted-foreground", Suspendu: "bg-warning/10 text-warning",
};

export function MemberDetailsDialog({ member, yearName, currency, onClose, onEdit, onStatus, historyOnly = false }: {
  member: Member; yearName: string; currency: string;
  onClose: () => void; onEdit?: () => void; onStatus?: (status: MemberStatus) => void;
  historyOnly?: boolean;
}) {
  const status = getMemberStatus(member);
  const initials = member.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  const identityFields = [
    { label: "Nom", value: memberValue(member, "surname") },
    { label: "Postnom", value: member.postname },
    { label: "Prénom", value: member.firstName },
    { label: "Genre", value: member.gender },
  ];
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="w-[calc(100%-2rem)] max-w-xl max-h-[calc(100dvh-2rem)] rounded-lg flex flex-col gap-0 p-0 overflow-hidden bg-card">
      <DialogHeader className="px-5 py-5 sm:px-7 sm:py-6 text-left shrink-0 border-b border-border bg-muted/30 space-y-0">
        <DialogDescription className="text-xs font-medium mb-4 pr-8">{historyOnly ? "Historique des paiements" : "Fiche membre"}</DialogDescription>
        <div className="flex items-start gap-4 pr-4">
          <span className="size-14 shrink-0 rounded-lg border border-primary/20 bg-primary/10 text-primary flex items-center justify-center font-display text-xl font-semibold" aria-hidden="true">{initials}</span>
          <div className="min-w-0 space-y-2">
            <DialogTitle className="font-display text-xl leading-snug tracking-normal break-words">{member.name}</DialogTitle>
            <div className="flex items-center gap-x-3 gap-y-2 flex-wrap">
              <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${memberStatusStyles[status]}`}><span className="size-1.5 rounded-full bg-current" />{status}</span>
              <span className="text-xs text-muted-foreground break-words">{member.function && member.function !== "Aucune" ? member.function : "Membre"}</span>
            </div>
          </div>
        </div>
      </DialogHeader>
      <div className="overflow-y-auto min-h-0 flex-1 px-5 sm:px-7 py-5 space-y-5">
        {!historyOnly && <><section aria-label="Identité">
          <h3 className="flex items-center gap-2 text-sm font-semibold mb-4"><UserRound className="size-4 text-muted-foreground" />Identité</h3>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
            {identityFields.map(field => <div key={field.label} className="min-w-0"><dt className="text-xs text-muted-foreground mb-1">{field.label}</dt><dd className="text-sm font-medium break-words">{field.value || "—"}</dd></div>)}
          </dl>
        </section>
        <section className="border-t border-border pt-4" aria-label="Coordonnées">
          <h3 className="text-sm font-semibold mb-2">Coordonnées</h3>
          <dl className="divide-y divide-border/60">
            <div className="flex items-center gap-3 py-3">
              <Phone className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1"><dt className="text-xs text-muted-foreground mb-1">Téléphone</dt><dd className="text-sm font-medium break-words">{member.phone || "—"}</dd></div>
              {member.phone && <Button asChild variant="ghost" size="icon" className="size-8 shrink-0" title="Appeler"><a href={`tel:${member.phone}`} aria-label="Appeler"><Phone className="size-4" /></a></Button>}
            </div>
            <div className="flex items-center gap-3 py-3">
              <Mail className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1"><dt className="text-xs text-muted-foreground mb-1">Email</dt><dd className="text-sm font-medium break-words">{member.email || "—"}</dd></div>
              {member.email && <Button asChild variant="ghost" size="icon" className="size-8 shrink-0" title="Écrire"><a href={`mailto:${member.email}`} aria-label="Écrire"><Mail className="size-4" /></a></Button>}
            </div>
            <div className="flex items-center gap-3 py-3"><CalendarDays className="size-4 shrink-0 text-muted-foreground" /><div><dt className="text-xs text-muted-foreground mb-1">Ajout au répertoire</dt><dd className="text-sm font-medium">{toFrDate(member.createdAt.slice(0, 10)) || "—"}</dd></div></div>
          </dl>
        </section></>}
        <MemberContributionHistory bordered={!historyOnly} key={`${member.id}-${yearName}`} memberId={member.id} yearName={yearName} currency={currency} />
      </div>
      {onEdit && onStatus && <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-t border-border bg-muted/20">
        <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="size-9" aria-label="Actions du membre" title="Actions du membre"><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {status !== "Suspendu" && <DropdownMenuItem onSelect={() => onStatus("Suspendu")}><PauseCircle className="size-4 mr-2" />Suspendre</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => onStatus(status === "Actif" ? "Inactif" : "Actif")}>{status === "Actif" ? <UserX className="size-4 mr-2" /> : <UserCheck className="size-4 mr-2" />}{status === "Actif" ? "Désactiver" : "Activer"}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button size="sm" onClick={onEdit}><Pencil className="size-4" />Modifier la fiche</Button>
      </div>}
    </DialogContent>
  </Dialog>;
}
