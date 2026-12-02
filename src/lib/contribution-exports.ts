import { formatDisplayDate } from "@/lib/display-prefs";
import { Member } from "./members";
import { Contributions } from "./store";
import { deliverMemberExport, drawKassaHeader } from "./member-exports";

export type ContributionExportFormat = "xlsx" | "pdf";

export type ContributionExportInput = {
  members: Member[];
  contributions: Contributions;
  months: string[];
  labelOf: (key: string) => string;
  currency: string;
  periodLabel: string;
  filterLabel: string;
  yearName?: string;
  // Cellules masquées par le filtre actif (affichées "—" dans le tableau)
  isVisible: (memberId: string, monthKey: string) => boolean;
};

// jsPDF/helvetica ne connaît ni l'espace fine insécable (U+202F) : on la remplace.
const money = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }).replace(/[  ]/g, " ");

export async function createContributionExport(
  input: ContributionExportInput,
  format: ContributionExportFormat
): Promise<Blob> {
  const { members, contributions, months, currency, periodLabel, filterLabel, yearName, isVisible, labelOf } = input;
  const headers = ["Membre", ...months.map(labelOf), "Total"];
  const rows = members.map((m) => {
    let total = 0;
    const cells = months.map((mk) => {
      if (!isVisible(m.id, mk)) return "—";
      const v = contributions[m.id]?.[mk] || 0;
      total += v;
      return v ? money(v) : "0";
    });
    return [m.name, ...cells, money(total)];
  });
  const monthTotals = months.map((mk) =>
    members.reduce((sum, m) => (isVisible(m.id, mk) ? sum + (contributions[m.id]?.[mk] || 0) : sum), 0)
  );
  const grandTotal = monthTotals.reduce((a, b) => a + b, 0);
  const footer = ["Total / période", ...monthTotals.map(money), money(grandTotal)];
  const exportedAt = formatDisplayDate(new Date());
  // jsPDF/helvetica ne connaît pas la flèche : on la remplace par « au ».
  const meta = `${periodLabel} | ${filterLabel} | Devise : ${currency} | Exporté le ${exportedAt}`.replace(/→/g, "au");

  if (format === "xlsx") {
    const { Workbook } = await import("exceljs");
    const workbook = new Workbook();
    workbook.creator = "Kassa";
    const sheet = workbook.addWorksheet("Contributions", { views: [{ state: "frozen", xSplit: 1, ySplit: 4 }] });
    sheet.addRow(["Kassa | Contributions"]);
    sheet.mergeCells(1, 1, 1, headers.length);
    sheet.getRow(1).font = { name: "Arial", size: 16, bold: true, color: { argb: "FF137A59" } };
    sheet.getRow(1).height = 24;
    sheet.addRow([`Exercice : ${yearName ?? "—"} | ${meta}`]);
    sheet.mergeCells(2, 1, 2, headers.length);
    sheet.getRow(2).font = { name: "Arial", size: 10, color: { argb: "FF5A6E68" } };
    sheet.addRow([]);
    sheet.addRow(headers);
    rows.forEach((row) => sheet.addRow(row));
    sheet.addRow(footer);
    const last = sheet.rowCount;
    sheet.eachRow((row, index) => {
      if (index <= 3) return;
      row.height = 22;
      row.eachCell((cell) => {
        cell.font = { name: "Arial", size: 10, bold: index === 4 || index === last, color: { argb: index === 4 ? "FFFFFFFF" : "FF172B25" } };
        cell.alignment = { vertical: "middle", horizontal: Number(cell.col) === 1 ? "left" : "right" };
        if (index === 4) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF137A59" } };
        else if (index === last) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD8EEE5" } };
        else if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F6F3" } };
      });
    });
    sheet.getColumn(1).width = 26;
    for (let i = 2; i <= headers.length; i++) sheet.getColumn(i).width = 12;
    const buffer = await workbook.xlsx.writeBuffer();
    return new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setProperties({ title: "Kassa — Contributions", author: "Kassa" });
  drawKassaHeader(doc as never, "Kassa | Contributions", `Exercice : ${yearName ?? "—"}`);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(doc.splitTextToSize(meta, 268) as string[], 14, 28);
  autoTable(doc, {
    head: [headers], body: rows, foot: [footer], startY: 33,
    margin: { left: 14, right: 14, bottom: 14, top: 14 },
    styles: { font: "helvetica", fontSize: 7.5, cellPadding: 2, textColor: [23, 43, 37] },
    headStyles: { fillColor: [19, 122, 89], textColor: [255, 255, 255] },
    footStyles: { fillColor: [216, 238, 229], textColor: [23, 43, 37], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [240, 246, 243] },
    columnStyles: { 0: { cellWidth: 34, halign: "left" } },
    rowPageBreak: "avoid",
    didDrawPage: () => { doc.setFontSize(8); doc.text(`Kassa • ${doc.getNumberOfPages()}`, 14, 203); },
  });
  return doc.output("blob");
}

export { deliverMemberExport as deliverContributionExport };
