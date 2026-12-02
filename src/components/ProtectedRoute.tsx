import { Navigate, useLocation } from "react-router-dom";
import { useStore } from "@/lib/store";
import Setup from "@/features/setup/pages/Setup";
import { useCanOpen } from "@/lib/access";
import { ShieldOff } from "lucide-react";

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const isAuth = useStore((s) => s.isAuthenticated);
  const setupStatus = useStore((s) => s.setupStatus);
  const location = useLocation();
  const canOpen = useCanOpen();
  if (!isAuth)
    return <Navigate to="/login" replace state={{ from: location }} />;
  if (setupStatus === "pending")
    return canOpen("/parametres") ? <Setup /> : <RestrictedNotice />;
  return <>{children}</>;
};

/** Shown instead of a page the signed-in role may not open. */
export const RequireAccess = ({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) => {
  const canOpen = useCanOpen();
  if (canOpen(path)) return <>{children}</>;
  return <RestrictedNotice />;
};

const RestrictedNotice = () => {
  return (
    <div className="flex flex-col items-center justify-center text-center py-24 gap-3">
      <div className="size-12 rounded-full bg-muted flex items-center justify-center">
        <ShieldOff className="size-6 text-muted-foreground" />
      </div>
      <h2 className="font-display text-xl font-semibold">Accès restreint</h2>
      <p className="text-sm text-muted-foreground max-w-sm">
        Votre rôle ne donne pas accès à cette page. Demandez à un administrateur
        de vous accorder la permission nécessaire.
      </p>
    </div>
  );
};
