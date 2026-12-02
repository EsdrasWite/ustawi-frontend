import * as React from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseFrDate, toFrDate } from "@/lib/fr-date";

type Props = {
  id?: string;
  /** Stored value, ISO `YYYY-MM-DD` ("" when empty). */
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
};

/** Date field for French users: type or pick `JJ/MM/AAAA`, still stored as ISO. */
export function FrenchDateInput({ id, value, onChange, min, max, disabled, required, className, placeholder = "JJ/MM/AAAA", ...aria }: Props) {
  const nativeRef = React.useRef<HTMLInputElement>(null);
  const [text, setText] = React.useState(() => toFrDate(value));
  // Re-sync the visible text whenever the value is set from outside (reset, prefill…).
  React.useEffect(() => {
    if (parseFrDate(text) !== value) setText(toFrDate(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const outOfRange = (iso: string) => Boolean((min && iso < min) || (max && iso > max));

  const onType = (raw: string) => {
    setText(raw);
    const iso = parseFrDate(raw);
    if (iso) onChange(iso);
  };

  return (
    <div className={cn("flex items-stretch gap-2", className)}>
      <Input
        id={id}
        value={text}
        onChange={(e) => onType(e.target.value)}
        onBlur={() => setText(toFrDate(value))}
        placeholder={placeholder}
        inputMode="numeric"
        autoComplete="off"
        maxLength={10}
        disabled={disabled}
        required={required}
        aria-label={aria["aria-label"] ?? "Date au format JJ/MM/AAAA"}
        aria-invalid={text.trim() !== "" && !parseFrDate(text) ? true : undefined}
        className="bg-background min-w-0 flex-1"
      />
      <div className="relative shrink-0">
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled}
          aria-label={aria["aria-label"] ? `${aria["aria-label"]} : choisir dans le calendrier` : "Choisir la date dans le calendrier"}
          className="px-3"
          onClick={() => {
            const el = nativeRef.current;
            if (!el) return;
            try { el.showPicker(); } catch { el.focus(); el.click(); }
          }}
        >
          <CalendarDays className="size-4" />
        </Button>
        {/* Native browser date picker, opened from the icon; result shown as JJ/MM/AAAA. */}
        <input
          ref={nativeRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          min={min}
          max={max}
          disabled={disabled}
          onChange={(e) => { const iso = e.target.value; if (iso && !outOfRange(iso)) { setText(toFrDate(iso)); onChange(iso); } }}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
      </div>
    </div>
  );
}
