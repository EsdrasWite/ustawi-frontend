import { formatDisplayDate } from "@/lib/display-prefs";
import { Member, memberColumns, memberValue, MemberFilters } from "./members";

export type MemberExportFormat = "xlsx" | "pdf";
export async function createMemberExport(members: Member[], format: MemberExportFormat, filters: MemberFilters, yearName?: string): Promise<Blob> {
  const headers = [...memberColumns.map(c => c.label), "Date d’adhésion"];
  const rows = members.map(m => [...memberColumns.map(c => memberValue(m, c.key)), formatDisplayDate(new Date(m.createdAt))]);
  if (format === "xlsx") {
    const { Workbook } = await import("exceljs");
    const workbook = new Workbook();
    workbook.creator = "Kassa";
    const sheet = workbook.addWorksheet("Membres", { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.addRow(headers);
    rows.forEach(row => sheet.addRow(row));
    sheet.columns.forEach((col, i) => { col.width = [22, 22, 20, 15, 22, 32, 26, 15, 20][i]; });
    sheet.eachRow((row, index) => {
      row.height = 28;
      row.eachCell(cell => {
        cell.font = { name: "Arial", size: 11, bold: index === 1, color: { argb: index === 1 ? "FFFFFFFF" : "FF172B25" } };
        cell.alignment = { vertical: "middle", wrapText: true };
        if (index === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF137A59" } };
        else if (index % 2 === 0) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F6F3" } };
      });
    });
    sheet.autoFilter = { from: "A1", to: "I1" };
    const buffer = await workbook.xlsx.writeBuffer();
    return new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setProperties({ title: "Kassa — Liste des membres", author: "Kassa" });
  drawKassaHeader(doc as never, "Kassa | Membres", yearName ? `Exercice : ${yearName}` : "Suivi financier");
  doc.setTextColor(23, 43, 37);
  doc.text(`${members.length} membre(s) | ${formatDisplayDate(new Date())}`, 14, 27);
  const filterText = `Statut : ${filters.status === "all" ? "Tous" : filters.status} | Fonction : ${filters.function === "all" ? "Toutes" : filters.function}${filters.search ? ` | Recherche : ${filters.search}` : ""}`;
  const lines = doc.splitTextToSize(filterText, 268) as string[];
  doc.text(lines, 14, 32);
  autoTable(doc, {
    head: [headers], body: rows, startY: 37 + (lines.length - 1) * 4,
    margin: { left: 14, right: 14, bottom: 16, top: 14 },
    styles: { font: "helvetica", fontSize: 8, cellPadding: 3, overflow: "linebreak", textColor: [23, 43, 37] },
    headStyles: { fillColor: [19, 122, 89], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [240, 246, 243] },
    columnStyles: { 0: { cellWidth: 31 }, 1: { cellWidth: 29 }, 2: { cellWidth: 28 }, 3: { cellWidth: 20 }, 4: { cellWidth: 34 }, 5: { cellWidth: 43 }, 6: { cellWidth: 33 }, 7: { cellWidth: 23 }, 8: { cellWidth: 28 } },
    rowPageBreak: "avoid",
    didDrawPage: () => { doc.setFontSize(8); doc.text(`Kassa • ${doc.getNumberOfPages()}`, 14, 203); },
  });
  return doc.output("blob");
}
export async function deliverMemberExport(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if ((error as DOMException).name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
type HeaderDoc = { setFillColor: (...a: number[]) => unknown; setDrawColor: (...a: number[]) => unknown; setLineWidth: (w: number) => unknown; roundedRect: (...a: [number, number, number, number, number, number, string]) => unknown; line: (x1: number, y1: number, x2: number, y2: number) => unknown; circle: (x: number, y: number, r: number, s: string) => unknown; setTextColor: (...a: number[]) => unknown; setFont: (f: string, s: string) => unknown; setFontSize: (n: number) => unknown; text: (t: string, x: number, y: number) => unknown };
/** En-tête PDF commun : logo Kassa (carré vert + portefeuille blanc), titre et sous-titre. */
export function drawKassaHeader(doc: HeaderDoc, title: string, subtitle: string) {
  doc.setFillColor(19, 122, 89); doc.roundedRect(14, 8, 14, 14, 3, 3, "F");
  doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.7);
  doc.roundedRect(17.2, 12, 7.6, 6.4, 1, 1, "S");
  doc.line(18.2, 12, 23.4, 10.6); doc.line(23.4, 10.6, 23.8, 12);
  doc.setFillColor(255, 255, 255); doc.circle(23, 15.2, 0.6, "F");
  doc.setTextColor(23, 43, 37);
  doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text(title, 31, 15);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(90, 110, 104);
  doc.text(subtitle, 31, 20.5);
  doc.setTextColor(23, 43, 37);
}
type LogoDoc = { getImageProperties: (data: string) => { width: number; height: number }; addImage: (data: string, format: string, x: number, y: number, w: number, h: number) => unknown };
/** Logo validé de l’association, apposé en haut à droite ; en-tête nu si l’image est illisible. */
export function drawAssociationLogo(doc: LogoDoc, logo: string | undefined, right: number, maxW = 20, maxH = 16, top = 7) {
  if (!logo) return;
  try {
    const format = logo.startsWith("data:image/png") ? "PNG" : "JPEG";
    const { width, height } = doc.getImageProperties(logo);
    const scale = Math.min(maxW / width, maxH / height);
    doc.addImage(logo, format, right - width * scale, top, width * scale, height * scale);
  } catch { /* logo illisible : en-tête sans logo */ }
}
