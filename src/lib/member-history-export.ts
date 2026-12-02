import { formatDisplayDate } from "@/lib/display-prefs";
import type { memberContributionHistory } from "./member-contribution-history";
import { drawAssociationLogo, drawKassaHeader } from "./member-exports";

export type MemberHistoryExportInput = ReturnType<typeof memberContributionHistory> & {
  memberName: string;
  yearName: string;
  currency: string;
  associationName: string;
  /** Logo validé de l’association (data URL PNG/JPEG). */
  logo?: string;
};

export function statusRecap(rows: MemberHistoryExportInput["rows"]) {
  const counts = { paid: 0, partial: 0, empty: 0 };
  for (const row of rows) {
    if (row.status === "partial") counts.partial += 1;
    else if (row.status === "empty") counts.empty += 1;
    else counts.paid += 1;
  }
  return counts;
}

const money = (amount: number, currency: string) => `${amount.toLocaleString("fr-FR", { maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, " ")} ${currency}`;
const statuses = { empty: "Impayé", partial: "Partiel", paid: "Payé", over: "Payé" };

export async function createMemberHistoryPdf(input: MemberHistoryExportInput): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({ title: `Kassa — Cotisations — ${input.memberName}`, author: "Kassa" });
  const first = input.rows[0];
  const last = input.rows.at(-1);
  const generatedAt = new Date();
  const recap = statusRecap(input.rows);
  let tableStart = 30;
  const pageHeader = () => {
    drawKassaHeader(doc as Parameters<typeof drawKassaHeader>[0], "Kassa | Cotisations", "Historique détaillé du membre");
    drawAssociationLogo(doc as Parameters<typeof drawAssociationLogo>[0], input.logo, 196);
    doc.setFontSize(10);
    let y = 30;
    for (const text of [
      `Association : ${input.associationName}`,
      `Membre : ${input.memberName}`,
      `Exercice : ${input.yearName}`,
      `Période : ${first?.long ?? "—"} au ${last?.long ?? "—"}`,
      `Généré le ${formatDisplayDate(generatedAt)} à ${generatedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
      `Récapitulatif : ${recap.paid} payé(s) · ${recap.partial} partiel(s) · ${recap.empty} impayé(s)`,
      `Total versé : ${money(input.total, input.currency)}`,
    ]) {
      const lines = doc.splitTextToSize(text, 182) as string[];
      doc.text(lines, 14, y);
      y += lines.length * 5 + 2;
    }
    tableStart = y + 2;
  };
  pageHeader();
  autoTable(doc, {
    startY: tableStart,
    margin: { top: tableStart, left: 14, right: 14, bottom: 18 },
    head: [["Période", "Statut", `Versé (${input.currency})`]],
    body: input.rows.map(row => [row.long, statuses[row.status], money(row.amount, input.currency)]),
    foot: [["Total de la période", "", money(input.total, input.currency)]],
    showFoot: "lastPage",
    styles: { font: "helvetica", fontSize: 10, cellPadding: 3, overflow: "linebreak", textColor: [23, 43, 37] },
    headStyles: { fillColor: [19, 122, 89], textColor: [255, 255, 255] },
    footStyles: { fillColor: [216, 238, 229], textColor: [23, 43, 37], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [240, 246, 243] },
    columnStyles: { 0: { cellWidth: 92 }, 1: { cellWidth: 35 }, 2: { cellWidth: 55, halign: "right" } },
    rowPageBreak: "avoid",
    willDrawPage: ({ pageNumber }) => { if (pageNumber > 1) pageHeader(); },
    didParseCell: data => {
      if (data.section === "foot" && data.column.index === 2) data.cell.styles.halign = "right";
      if (data.section !== "body" || data.column.index !== 1) return;
      const status = input.rows[data.row.index]?.status;
      data.cell.styles.textColor = status === "empty" ? [170, 42, 42] : status === "partial" ? [145, 97, 16] : [19, 122, 89];
    },
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(90, 110, 104);
    doc.text(`Kassa | Exporté le ${formatDisplayDate(generatedAt)}`, 14, 287);
    doc.text(`Page ${page} / ${pages}`, 196, 287, { align: "right" });
  }
  return doc.output("blob");
}

export { deliverMemberExport as deliverMemberHistoryPdf } from "./member-exports";