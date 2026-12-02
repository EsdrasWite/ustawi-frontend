import { useCan } from "@/lib/access";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Bell, ChevronRight, Wallet, FlagOff, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useStore } from "@/lib/store";
import { useAlerts } from "@/lib/finance";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AccountMenu } from "./AccountMenu";
import { FiscalYearMenu } from "./fiscal/FiscalYearMenu";
import { navigationItems } from "./navigation-items";

export function Navbar() {
  const { pathname, hash } = useLocation();
  const collapsed = useStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const alerts = useAlerts();
  const setupStatus = useStore((s) => s.setupStatus);
  const endDemo = useStore((s) => s.endDemo);
  const canSettings = useCan("settings");
  const navigate = useNavigate();
  const finishDemo = () => { endDemo(); navigate("/", { replace: true, state: { startWizard: true } }); };
  const title = pathname === "/parametres" ? "Paramètres" : pathname === "/profil" ? (hash ? "Paramètres" : "Mon profil") : navigationItems.find((item) => item.to === pathname)?.label || "Kassa";
  const notifications = [
    ...(alerts.unpaidRows.length ? [{ label: `${alerts.unpaidRows.length} membre(s) sans contribution ce mois`, to: "/contributions" }] : []),
    ...(alerts.expensesOverContrib ? [{ label: "Les dépenses dépassent les contributions", to: "/synthese" }] : []),
    ...(alerts.incompleteMonths.length ? [{ label: `${alerts.incompleteMonths.length} période(s) incomplète(s)`, to: "/contributions" }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] min-h-20 items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 py-3">
        <div className="flex min-w-0 items-center gap-4">
          <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="hidden lg:inline-flex shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={toggleSidebar} aria-label={collapsed ? "Déployer le menu" : "Réduire le menu"}>{collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}</Button></TooltipTrigger><TooltipContent>{collapsed ? "Déployer le menu" : "Réduire le menu"}</TooltipContent></Tooltip>
          <nav aria-label="Fil d’Ariane" className="flex min-w-0 items-center gap-2 text-sm sm:gap-3">
            <Link to="/" className="shrink-0 flex items-center gap-2 font-display font-semibold text-foreground"><span className="lg:hidden size-8 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow"><Wallet className="size-4 text-primary-foreground" /></span>Kassa</Link><ChevronRight className="size-4 shrink-0 text-muted-foreground" /><span className="truncate text-muted-foreground">{title}</span>
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          {setupStatus === "demo" && canSettings && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 border-primary/40 text-primary hover:bg-primary/10" aria-label="Terminer le mode démo"><FlagOff className="size-4" /><span className="hidden sm:inline">Terminer le mode démo</span></Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Terminer le mode démo ?</AlertDialogTitle>
                  <AlertDialogDescription>Les membres, contributions et dépenses fictifs seront supprimés. Vous passerez ensuite à la configuration initiale de votre association.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                  <AlertDialogAction onClick={finishDemo}>Démarrer la configuration</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          {setupStatus === "configured" && <FiscalYearMenu />}
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="relative text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Notifications"><Bell />{notifications.length > 0 && <span className="absolute right-2 top-2 size-1.5 rounded-full bg-destructive" />}</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)] bg-popover border-border rounded-lg">
              <DropdownMenuLabel>Notifications</DropdownMenuLabel><DropdownMenuSeparator className="bg-border" />
              {notifications.length ? notifications.map((item) => <DropdownMenuItem key={item.label} asChild className="focus:bg-muted focus:text-foreground"><Link to={item.to} className="whitespace-normal py-3">{item.label}</Link></DropdownMenuItem>) : <p className="p-3 text-sm text-muted-foreground">Aucune alerte pour le moment.</p>}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="lg:hidden"><AccountMenu collapsed placement="bottom" /></div>
        </div>
      </div>
    </header>
  );
}