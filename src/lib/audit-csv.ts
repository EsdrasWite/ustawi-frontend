import type { AccessLogEntry } from "./access";

const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;

/** Builds a CSV (semicolon-separated, Excel FR friendly) from the journal rows shown. */
export function auditCsv(rows: AccessLogEntry[], kindLabel: (k: AccessLogEntry["kind"]) => string): string {
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "medium" });
  const lines = [["Date", "Type", "Détails", "Administrateur"].map(cell).join(";")];
  for (const e of rows) lines.push([fmt.format(new Date(e.at)), kindLabel(e.kind), e.details, e.actor].map(cell).join(";"));
  return "\uFEFF" + lines.join("\r\n");
}

export function downloadCsv(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
