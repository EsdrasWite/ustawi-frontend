import { formatDisplayDate } from "@/lib/display-prefs";
import { deliverMemberExport, drawKassaHeader } from "./member-exports";

export type RankingRow = {
  rank: number;
  name: string;
  total: number;
};

export type RankingExportInput = {
  rows: RankingRow[];
  currency: string;
  yearName?: string;
};

// jsPDF/helvetica ne connaît ni l'espace fine insécable (U+202F) : on la remplace.
const money = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }).replace(/[  ]/g, " ");

export async function createRankingXlsx(input: RankingExportInput): Promise<Blob> {
  const { rows, currency, yearName } = input;
  const { Workbook } = await import("exceljs");
  const wb = new Workbook(); wb.creator = "Kassa";
  const sheet = wb.addWorksheet("Classement");
  sheet.addRow(["Kassa | Classement des membres"]).font = { name: "Arial", size: 16, bold: true, color: { argb: "FF137A59" } };
  sheet.addRow([`Exercice : ${yearName ?? "—"} | Devise : ${currency} | Exporté le ${formatDisplayDate(new Date())}`]).font = { name: "Arial", size: 10, color: { argb: "FF5A6E68" } };
  sheet.addRow([]);
  const head = sheet.addRow(["Rang", "Membre", "Contribution totale"]);
  rows.forEach((r) => sheet.addRow([r.rank, r.name, r.total]));
  const foot = sheet.addRow(["", "Total", rows.reduce((s, r) => s + r.total, 0)]);
  head.eachCell((c) => { c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF137A59" } }; });
  foot.eachCell((c) => { c.font = { name: "Arial", bold: true }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD8EEE5" } }; });
  sheet.columns.forEach((col, i) => { col.width = i === 0 ? 10 : i === 1 ? 34 : 22; if (i === 2) col.numFmt = "# ##0.##"; });
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([new Uint8Array(buf)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function createRankingPdf(input: RankingExportInput): Promise<Blob> {
  const { rows, currency, yearName } = input;
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setProperties({ title: "Kassa — Classement des membres", author: "Kassa" });
  drawKassaHeader(doc as never, "Kassa | Classement des membres", `Exercice : ${yearName ?? "—"}`);
  const exportedAt = formatDisplayDate(new Date());
  doc.text(doc.splitTextToSize(`${rows.length} membre(s) classé(s) | Devise : ${currency} | Exporté le ${exportedAt}`, 178) as string[], 14, 28);

  const body = rows.map((r) => [`#${r.rank}`, r.name, money(r.total)]);
  const footer = ["", "Total", money(rows.reduce((s, r) => s + r.total, 0))];

  autoTable(doc, {
    head: [[{ content: "Rang", styles: { halign: "left" as const } }, { content: "Membre", styles: { halign: "left" as const } }, "Contribution totale"]],
    body,
    foot: [[{ content: "", styles: { halign: "left" as const } }, { content: "Total", styles: { halign: "left" as const } }, footer[2]]],
    startY: 33,
    margin: { left: 14, right: 14, bottom: 14, top: 14 },
    styles: { font: "helvetica", fontSize: 9, cellPadding: 2.5, textColor: [23, 43, 37], halign: "right" },
    headStyles: { fillColor: [19, 122, 89], textColor: [255, 255, 255] },
    footStyles: { fillColor: [216, 238, 229], textColor: [23, 43, 37], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [240, 246, 243] },
    columnStyles: { 0: { cellWidth: 18, halign: "left" }, 1: { halign: "left" } },
    rowPageBreak: "avoid",
    didDrawPage: () => { doc.setFontSize(8); doc.text(`Kassa • ${doc.getNumberOfPages()}`, 14, 290); },
  });
  return doc.output("blob");
}

export async function createRankingExport(input: RankingExportInput, format: "xlsx" | "pdf") {
  return format === "pdf" ? createRankingPdf(input) : createRankingXlsx(input);
}
export { deliverMemberExport as deliverRankingExport };
