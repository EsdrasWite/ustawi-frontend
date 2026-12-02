import { formatDisplayDate } from "@/lib/display-prefs";
import { deliverMemberExport, drawAssociationLogo, drawKassaHeader } from "./member-exports";

export type SynthesisRow = {
  long: string;
  contrib: number;
  cumContrib: number;
  expense: number;
  cumExpense: number;
  balance: number;
};

export type SynthesisExportInput = {
  rows: SynthesisRow[];
  opening: number;
  currency: string;
  periodLabel: string; // ex. "Semaine", "Mois", "Jour"
  yearName?: string;
  associationName?: string;
  /** Logo validé de l’association (data URL PNG/JPEG). */
  logo?: string;
};

// jsPDF/helvetica ne connaît ni l'espace fine insécable (U+202F) ni la flèche : on les remplace.
const money = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, " ");

/** Totaux de la synthèse : cotisations encaissées, dépenses et solde de fin de période. */
export function synthesisTotals(rows: SynthesisRow[], opening: number) {
  return {
    contrib: rows.reduce((s, r) => s + r.contrib, 0),
    expense: rows.reduce((s, r) => s + r.expense, 0),
    balance: rows[rows.length - 1]?.balance ?? opening,
  };
}

function synthesisTable(input: SynthesisExportInput) {
  const { rows, opening, periodLabel } = input;
  const headers = [periodLabel, "Solde à l'ouverture", "Contributions", "Cumul contributions", "Dépenses", "Cumul dépenses", "Solde cumulé"];
  const body = rows.map((r, i) => [
    r.long,
    i === 0 ? money(opening) : "—",
    r.contrib > 0 ? money(r.contrib) : "—",
    money(r.cumContrib),
    r.expense > 0 ? `-${money(r.expense)}` : "—",
    r.cumExpense > 0 ? `-${money(r.cumExpense)}` : "—",
    money(r.balance),
  ]);
  const last = rows[rows.length - 1];
  const t = synthesisTotals(rows, opening);
  const footer = [
    "Total",
    money(opening),
    money(t.contrib),
    money(last?.cumContrib ?? 0),
    t.expense ? `-${money(t.expense)}` : "0",
    last && last.cumExpense > 0 ? `-${money(last.cumExpense)}` : "—",
    money(t.balance),
  ];
  return { headers, body, footer };
}

export async function createSynthesisXlsx(input: SynthesisExportInput): Promise<Blob> {
  const { rows, opening, currency, yearName } = input;
  const { headers } = synthesisTable(input);
  const { Workbook } = await import("exceljs");
  const wb = new Workbook(); wb.creator = "Kassa";
  const sheet = wb.addWorksheet("Synthèse");
  sheet.addRow(["Kassa | Synthèse financière"]).font = { name: "Arial", size: 16, bold: true, color: { argb: "FF137A59" } };
  sheet.addRow([`Exercice : ${yearName ?? "—"} | Devise : ${currency} | Exporté le ${formatDisplayDate(new Date())}`]).font = { name: "Arial", size: 10, color: { argb: "FF5A6E68" } };
  sheet.addRow([]);
  const head = sheet.addRow(headers);
  rows.forEach((r, i) => sheet.addRow([r.long, i === 0 ? opening : null, r.contrib, r.cumContrib, r.expense ? -r.expense : 0, r.cumExpense ? -r.cumExpense : 0, r.balance]));
  const last = rows[rows.length - 1];
  const foot = sheet.addRow(["Total", opening, rows.reduce((s, r) => s + r.contrib, 0), last?.cumContrib ?? 0, -rows.reduce((s, r) => s + r.expense, 0), -(last?.cumExpense ?? 0), last?.balance ?? opening]);
  head.eachCell(c => { c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF137A59" } }; });
  foot.eachCell(c => { c.font = { name: "Arial", bold: true }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD8EEE5" } }; });
  sheet.columns.forEach((col, i) => { col.width = i === 0 ? 26 : 18; if (i > 0) col.numFmt = "# ##0.##"; });
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([new Uint8Array(buf)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function createSynthesisPdf(input: SynthesisExportInput): Promise<Blob> {
  const { rows, opening, currency, yearName, associationName, logo } = input;
  const { headers, body, footer } = synthesisTable(input);
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setProperties({ title: "Kassa — Synthèse financière", author: "Kassa" });
  drawKassaHeader(doc as never, "Kassa | Synthèse financière", `Exercice : ${yearName ?? "—"}`);
  drawAssociationLogo(doc as never, logo, 283);
  const exportedAt = formatDisplayDate(new Date());
  const range = rows.length ? `Période : ${rows[0].long} au ${rows[rows.length - 1].long}` : "Aucune période";
  const t = synthesisTotals(rows, opening);
  const meta = [
    `Association : ${associationName ?? "Association"}`,
    `${range} | Devise : ${currency} | Exporté le ${exportedAt}`,
    `Totaux : contributions ${money(t.contrib)} · dépenses ${t.expense ? `-${money(t.expense)}` : "0"} · solde ${money(t.balance)}`,
  ];
  let metaY = 28;
  for (const line of meta) {
    const lines = doc.splitTextToSize(line, 268) as string[];
    doc.text(lines, 14, metaY);
    metaY += lines.length * 4.5 + 1.5;
  }

  autoTable(doc, {
    head: [headers.map((h, i) => i === 0 ? { content: h, styles: { halign: "left" as const } } : h)], body, foot: [footer.map((f, i) => i === 0 ? { content: f, styles: { halign: "left" as const } } : f)], startY: metaY,
    margin: { left: 14, right: 14, bottom: 14, top: 14 },
    styles: { font: "helvetica", fontSize: 8, cellPadding: 2, textColor: [23, 43, 37], halign: "right" },
    headStyles: { fillColor: [19, 122, 89], textColor: [255, 255, 255] },
    footStyles: { fillColor: [216, 238, 229], textColor: [23, 43, 37], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [240, 246, 243] },
    columnStyles: { 0: { cellWidth: 44, halign: "left" } },
    rowPageBreak: "avoid",
    didDrawPage: () => { doc.setFontSize(8); doc.text(`Kassa • ${doc.getNumberOfPages()}`, 14, 203); },
  });
  return doc.output("blob");
}

export async function createSynthesisExport(input: SynthesisExportInput, format: "xlsx" | "pdf") {
  return format === "pdf" ? createSynthesisPdf(input) : createSynthesisXlsx(input);
}
export { deliverMemberExport as deliverSynthesisExport };

export type PeriodReportInput = {
  rows: SynthesisRow[]; // périodes retenues (ordre chronologique)
  expenses: { date: string; description: string; amount: number; category?: string }[];
  memberContributions: { memberId: string; name: string; total: number }[];
  currency: string;
  periodLabel: string;
  yearName?: string;
  associationName?: string;
  /** Logo validé de l’association (data URL PNG/JPEG). */
  logo?: string;
};

/** Rapport PDF : récapitulatif contributions / dépenses / solde sur une période choisie. */
export async function createPeriodReportPdf(input: PeriodReportInput): Promise<Blob> {
  const { rows, expenses, memberContributions, currency, periodLabel, yearName, associationName, logo } = input;
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setProperties({ title: "Kassa — Rapport de période", author: "Kassa" });
  drawKassaHeader(doc as never, "Kassa | Rapport de période", `Exercice : ${yearName ?? "—"}`);
  drawAssociationLogo(doc as never, logo, 196);
  const first = rows[0], last = rows[rows.length - 1];
  const start = first ? first.balance - first.contrib + first.expense : 0;
  const contrib = rows.reduce((s, r) => s + r.contrib, 0);
  const spent = rows.reduce((s, r) => s + r.expense, 0);
  const end = last?.balance ?? start;
  const generatedAt = new Date();
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  const meta = [
    `Association : ${associationName ?? "Association"}`,
    `Période : ${first?.long ?? "—"} au ${last?.long ?? "—"} (${rows.length} ${periodLabel.toLowerCase()}(s)) | Devise : ${currency}`,
    `Généré le ${formatDisplayDate(generatedAt)} à ${generatedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
  ];
  let metaY = 28;
  for (const line of meta) {
    const lines = doc.splitTextToSize(line, 182) as string[];
    doc.text(lines, 14, metaY);
    metaY += lines.length * 4.5 + 1.5;
  }
  const green: [number, number, number] = [19, 122, 89];
  autoTable(doc, {
    startY: metaY, theme: "grid", margin: { left: 14, right: 14 },
    head: [["Récapitulatif", `Montant (${currency})`]],
    body: [["Solde en début de période", money(start)], ["Contributions encaissées", money(contrib)], ["Dépenses", spent ? `-${money(spent)}` : "0"]],
    foot: [["Solde en fin de période", money(end)]],
    styles: { font: "helvetica", fontSize: 10, cellPadding: 3, textColor: [23, 43, 37] },
    headStyles: { fillColor: green }, footStyles: { fillColor: [216, 238, 229], textColor: [23, 43, 37], fontStyle: "bold" },
    columnStyles: { 1: { halign: "right" } },
  });
  const sectionTitle = (title: string) => {
    let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    if (y > doc.internal.pageSize.getHeight() - 42) { doc.addPage(); y = 20; }
    doc.setTextColor(23, 43, 37);
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text(title, 14, y);
    return y + 3;
  };
  const y1 = sectionTitle("Détail par période");
  autoTable(doc, {
    startY: y1, margin: { left: 14, right: 14, bottom: 18 },
    head: [[periodLabel, "Contributions", "Dépenses", "Solde cumulé"]],
    body: rows.map((r) => [r.long, r.contrib ? money(r.contrib) : "—", r.expense ? `-${money(r.expense)}` : "—", money(r.balance)]),
    foot: [["Total", money(contrib), spent ? `-${money(spent)}` : "—", money(end)]],
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2, halign: "right", textColor: [23, 43, 37] },
    headStyles: { fillColor: green }, footStyles: { fillColor: [216, 238, 229], textColor: [23, 43, 37], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [240, 246, 243] }, columnStyles: { 0: { halign: "left" } }, rowPageBreak: "avoid",
  });
  const membersY = sectionTitle("Contributions par membre");
  autoTable(doc, {
    startY: membersY, margin: { left: 14, right: 14, top: 18, bottom: 18 },
    head: [["Membre", `Contributions (${currency})`]],
    body: memberContributions.length
      ? memberContributions.map((m) => [m.name, money(m.total)])
      : [["Aucun membre sur cet exercice", "0"]],
    foot: [["Total des contributions", money(memberContributions.reduce((sum, m) => sum + m.total, 0))]],
    showFoot: "lastPage", rowPageBreak: "avoid",
    styles: { font: "helvetica", fontSize: 9, cellPadding: 3, overflow: "linebreak", textColor: [23, 43, 37] },
    headStyles: { fillColor: green },
    footStyles: { fillColor: [216, 238, 229], textColor: [23, 43, 37], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [240, 246, 243] },
    columnStyles: { 0: { cellWidth: 122 }, 1: { halign: "right" } },
  });
  const y2 = sectionTitle("Dépenses de la période");
  autoTable(doc, {
    startY: y2, margin: { left: 14, right: 14, bottom: 18 },
    head: [["Date", "Description", "Catégorie", "Montant"]],
    body: expenses.length ? expenses.map((e) => [e.date.split("-").reverse().join("/"), e.description, e.category ?? "—", `-${money(e.amount)}`]) : [["—", "Aucune dépense sur la période", "—", "—"]],
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 2, textColor: [23, 43, 37] },
    headStyles: { fillColor: green }, alternateRowStyles: { fillColor: [240, 246, 243] }, columnStyles: { 3: { halign: "right" } },
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page); doc.setTextColor(90, 110, 104);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8);
    doc.text(`Kassa | ${page} / ${pages}`, 14, doc.internal.pageSize.getHeight() - 7);
  }
  return doc.output("blob");
}
