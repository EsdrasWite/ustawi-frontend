import { Banknote } from "lucide-react";
import { PaymentMethod, methodOf } from "@/lib/payment-methods";
import { cn } from "@/lib/utils";

const tone: Record<PaymentMethod, string> = {
  cash: "bg-success/15 text-success border-success/30",
  airtel: "bg-destructive/15 text-destructive border-destructive/30",
  orange: "bg-warning/15 text-warning border-warning/30",
  mpesa: "bg-success/15 text-success border-success/30",
  card: "bg-info/15 text-info border-info/30",
};

/** Small round logo-like mark for a payment channel. */
export function MethodLogo({ method, className }: { method?: PaymentMethod; className?: string }) {
  const m = methodOf(method);
  return (
    <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-[9px] font-bold", tone[m.id], className)} aria-hidden>
      {m.id === "cash" ? <Banknote className="size-3" /> : m.short}
    </span>
  );
}

export function MethodBadge({ method }: { method?: PaymentMethod }) {
  const m = methodOf(method);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium", tone[m.id])}>
      <MethodLogo method={m.id} className="size-4 border-0" />{m.label}
    </span>
  );
}
