import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { useDisplayPrefs } from "@/lib/display-prefs";

const ACCENTS = { "Émeraude": "emeraude", Bleu: "bleu", Corail: "corail", Indigo: "indigo", Ambre: "ambre" } as const;

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const theme = useStore((s) => s.theme);
  const accent = useDisplayPrefs((s) => s.accent);
  // Re-render the whole app when formats change so every formatted value updates.
  const formatKey = useDisplayPrefs((s) => `${s.dateFormat}|${s.numberFormat}|${s.decimals}`);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  }, [theme]);
  useEffect(() => { document.documentElement.dataset.accent = ACCENTS[accent] ?? "emeraude"; }, [accent]);

  return <div key={formatKey} className="contents">{children}</div>;
};
