import * as XLSX from "xlsx";
import type { CompareResponse } from "@/types/audit";
import { normalizeWeights } from "@/lib/scoring";

function colLetter(index0: number): string {
  let n = index0 + 1;
  let s = "";
  while (n > 0) {
    const mod = (n - 1) % 26;
    s = String.fromCharCode(65 + mod) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * Client-side SheetJS (.xlsx) fallback exporter with live Excel formulas
 * (SUM, MIN, MAX, AVERAGE, and weighted total score referencing editable weight cells).
 */
export function exportAuditExcelClient(audit: CompareResponse): void {
  const wb = XLSX.utils.book_new();
  const quotes = audit.quotes;
  const norm = normalizeWeights(audit.weights);
  const currFmt =
    audit.base_currency === "PEN"
      ? '"S/ "#,##0.00'
      : audit.base_currency === "EUR"
        ? '"€"#,##0.00'
        : '"$"#,##0.00';

  const firstQCol = colLetter(2); // C
  const lastQCol = colLetter(2 + quotes.length - 1);
  const minColIdx = 2 + quotes.length;
  const minCol = colLetter(minColIdx);
  const maxCol = colLetter(minColIdx + 2);

  // =========================================================================
  // SHEET 1: Resumen Comparativo
  // =========================================================================
  const summaryRows: Array<Array<string | number | XLSX.CellObject>> = [
    [`DOCAUDIT AI — ${audit.project_title.toUpperCase()}`],
    [
      `Generado: ${new Date().toLocaleString("es-PE")} | Moneda: ${audit.base_currency} | Fórmulas vivas activas`,
    ],
    [],
    ["CRITERIOS DE PONDERACIÓN", "Peso (%)"],
    ["Precio Total (con IGV)", { t: "n", v: Number(norm.price.toFixed(4)), z: "0.0%" }],
    ["Plazo de Entrega (días)", { t: "n", v: Number(norm.delivery.toFixed(4)), z: "0.0%" }],
    ["Garantía Técnica (meses)", { t: "n", v: Number(norm.warranty.toFixed(4)), z: "0.0%" }],
    ["Seguridad Contractual (Riesgo)", { t: "n", v: Number(norm.risk.toFixed(4)), z: "0.0%" }],
    ["Total Ponderación", { t: "n", f: "SUM(B5:B8)", z: "0.0%" }],
    [],
    [
      "Dimensión / Indicador",
      "Unidad",
      ...quotes.map((q) =>
        q.is_recommended ? `${q.provider_name} ★ RECOMENDADO` : q.provider_name
      ),
      "Mínimo",
      "Promedio",
      "Máximo",
      "Suma Total",
    ],
  ];

  // Row 12 (1-indexed) -> index 11
  summaryRows.push([
    "RUC / ID Fiscal",
    "ID",
    ...quotes.map((q) => q.tax_id),
    "—",
    "—",
    "—",
    "—",
  ]);
  summaryRows.push([
    "Archivo PDF",
    "Documento",
    ...quotes.map((q) => q.file_name),
    "—",
    "—",
    "—",
    "—",
  ]);

  // Row 14: Subtotal
  summaryRows.push([
    "Subtotal (sin IGV)",
    audit.base_currency,
    ...quotes.map((q) => ({ t: "n" as const, v: q.subtotal, z: currFmt })),
    { t: "n", f: `MIN(${firstQCol}14:${lastQCol}14)`, z: currFmt },
    { t: "n", f: `AVERAGE(${firstQCol}14:${lastQCol}14)`, z: currFmt },
    { t: "n", f: `MAX(${firstQCol}14:${lastQCol}14)`, z: currFmt },
    { t: "n", f: `SUM(${firstQCol}14:${lastQCol}14)`, z: currFmt },
  ]);

  // Row 15: IGV (18%) live formula
  summaryRows.push([
    "IGV (18%)",
    audit.base_currency,
    ...quotes.map((q, idx) => ({
      t: "n" as const,
      f: `ROUND(${colLetter(2 + idx)}14*${q.igv_rate},2)`,
      z: currFmt,
    })),
    { t: "n", f: `MIN(${firstQCol}15:${lastQCol}15)`, z: currFmt },
    { t: "n", f: `AVERAGE(${firstQCol}15:${lastQCol}15)`, z: currFmt },
    { t: "n", f: `MAX(${firstQCol}15:${lastQCol}15)`, z: currFmt },
    { t: "n", f: `SUM(${firstQCol}15:${lastQCol}15)`, z: currFmt },
  ]);

  // Row 16: Total con IGV live SUM formula
  summaryRows.push([
    "Total con IGV (18%)",
    audit.base_currency,
    ...quotes.map((_, idx) => ({
      t: "n" as const,
      f: `SUM(${colLetter(2 + idx)}14:${colLetter(2 + idx)}15)`,
      z: currFmt,
    })),
    { t: "n", f: `MIN(${firstQCol}16:${lastQCol}16)`, z: currFmt },
    { t: "n", f: `AVERAGE(${firstQCol}16:${lastQCol}16)`, z: currFmt },
    { t: "n", f: `MAX(${firstQCol}16:${lastQCol}16)`, z: currFmt },
    { t: "n", f: `SUM(${firstQCol}16:${lastQCol}16)`, z: currFmt },
  ]);

  // Row 17: Plazo de entrega
  summaryRows.push([
    "Plazo de Entrega",
    "Días",
    ...quotes.map((q) => ({ t: "n" as const, v: q.delivery_days, z: '#,##0" días"' })),
    { t: "n", f: `MIN(${firstQCol}17:${lastQCol}17)`, z: '#,##0" días"' },
    { t: "n", f: `AVERAGE(${firstQCol}17:${lastQCol}17)`, z: '#,##0.0" días"' },
    { t: "n", f: `MAX(${firstQCol}17:${lastQCol}17)`, z: '#,##0" días"' },
    { t: "n", f: `SUM(${firstQCol}17:${lastQCol}17)`, z: '#,##0" días"' },
  ]);

  // Row 18: Garantía
  summaryRows.push([
    "Garantía Técnica",
    "Meses",
    ...quotes.map((q) => ({ t: "n" as const, v: q.warranty_months, z: '#,##0" meses"' })),
    { t: "n", f: `MIN(${firstQCol}18:${lastQCol}18)`, z: '#,##0" meses"' },
    { t: "n", f: `AVERAGE(${firstQCol}18:${lastQCol}18)`, z: '#,##0.0" meses"' },
    { t: "n", f: `MAX(${firstQCol}18:${lastQCol}18)`, z: '#,##0" meses"' },
    { t: "n", f: `SUM(${firstQCol}18:${lastQCol}18)`, z: '#,##0" meses"' },
  ]);

  // Row 19: Validez
  summaryRows.push([
    "Validez de Oferta",
    "Días",
    ...quotes.map((q) => ({ t: "n" as const, v: q.offer_validity_days, z: '#,##0" días"' })),
    { t: "n", f: `MIN(${firstQCol}19:${lastQCol}19)`, z: '#,##0" días"' },
    { t: "n", f: `AVERAGE(${firstQCol}19:${lastQCol}19)`, z: '#,##0.0" días"' },
    { t: "n", f: `MAX(${firstQCol}19:${lastQCol}19)`, z: '#,##0" días"' },
    "—",
  ]);

  // Row 20: Riesgo Contractual
  summaryRows.push([
    "Índice de Riesgo Contractual",
    "0-100 (menor mejor)",
    ...quotes.map((q) => ({ t: "n" as const, v: q.risk_index, z: "0.0" })),
    { t: "n", f: `MIN(${firstQCol}20:${lastQCol}20)`, z: "0.0" },
    { t: "n", f: `AVERAGE(${firstQCol}20:${lastQCol}20)`, z: "0.0" },
    { t: "n", f: `MAX(${firstQCol}20:${lastQCol}20)`, z: "0.0" },
    "—",
  ]);

  // Row 21-22: Payment & Penalties
  summaryRows.push([
    "Condiciones de Pago",
    "Texto",
    ...quotes.map((q) => q.payment_terms),
    "—",
    "—",
    "—",
    "—",
  ]);
  summaryRows.push([
    "Penalidades / SLA",
    "Texto",
    ...quotes.map((q) => q.penalties_summary),
    "—",
    "—",
    "—",
    "—",
  ]);

  // Row 23: Empty separator, Row 24: Scoring header
  summaryRows.push([]);
  summaryRows.push(["MATRIZ DE PUNTAJE PONDERADO (FÓRMULAS VIVAS 0–100)"]);

  // Row 25: Puntaje Precio
  summaryRows.push([
    "Puntaje Precio (normalizado)",
    "0-100",
    ...quotes.map((_, idx) => ({
      t: "n" as const,
      f: `IF(${colLetter(2 + idx)}16>0,ROUND(($${minCol}$16/${colLetter(2 + idx)}16)*100,1),0)`,
      z: "0.0",
    })),
    { t: "n", f: `MIN(${firstQCol}25:${lastQCol}25)`, z: "0.0" },
    { t: "n", f: `AVERAGE(${firstQCol}25:${lastQCol}25)`, z: "0.0" },
    { t: "n", f: `MAX(${firstQCol}25:${lastQCol}25)`, z: "0.0" },
    "—",
  ]);

  // Row 26: Puntaje Plazo
  summaryRows.push([
    "Puntaje Plazo de Entrega",
    "0-100",
    ...quotes.map((_, idx) => ({
      t: "n" as const,
      f: `IF(${colLetter(2 + idx)}17>0,ROUND(($${minCol}$17/${colLetter(2 + idx)}17)*100,1),0)`,
      z: "0.0",
    })),
    { t: "n", f: `MIN(${firstQCol}26:${lastQCol}26)`, z: "0.0" },
    { t: "n", f: `AVERAGE(${firstQCol}26:${lastQCol}26)`, z: "0.0" },
    { t: "n", f: `MAX(${firstQCol}26:${lastQCol}26)`, z: "0.0" },
    "—",
  ]);

  // Row 27: Puntaje Garantía
  summaryRows.push([
    "Puntaje Garantía Técnica",
    "0-100",
    ...quotes.map((_, idx) => ({
      t: "n" as const,
      f: `IF($${maxCol}$18>0,ROUND((${colLetter(2 + idx)}18/$${maxCol}$18)*100,1),100)`,
      z: "0.0",
    })),
    { t: "n", f: `MIN(${firstQCol}27:${lastQCol}27)`, z: "0.0" },
    { t: "n", f: `AVERAGE(${firstQCol}27:${lastQCol}27)`, z: "0.0" },
    { t: "n", f: `MAX(${firstQCol}27:${lastQCol}27)`, z: "0.0" },
    "—",
  ]);

  // Row 28: Puntaje Riesgo
  summaryRows.push([
    "Puntaje Seguridad Contractual",
    "0-100",
    ...quotes.map((_, idx) => ({
      t: "n" as const,
      f: `ROUND(MAX(0,100-${colLetter(2 + idx)}20),1)`,
      z: "0.0",
    })),
    { t: "n", f: `MIN(${firstQCol}28:${lastQCol}28)`, z: "0.0" },
    { t: "n", f: `AVERAGE(${firstQCol}28:${lastQCol}28)`, z: "0.0" },
    { t: "n", f: `MAX(${firstQCol}28:${lastQCol}28)`, z: "0.0" },
    "—",
  ]);

  // Row 29: PUNTAJE TOTAL PONDERADO
  summaryRows.push([
    "PUNTAJE TOTAL PONDERADO",
    "0-100",
    ...quotes.map((_, idx) => {
      const c = colLetter(2 + idx);
      return {
        t: "n" as const,
        f: `ROUND((${c}25*$B$5)+(${c}26*$B$6)+(${c}27*$B$7)+(${c}28*$B$8),1)`,
        z: "0.0",
      };
    }),
    { t: "n", f: `MIN(${firstQCol}29:${lastQCol}29)`, z: "0.0" },
    { t: "n", f: `AVERAGE(${firstQCol}29:${lastQCol}29)`, z: "0.0" },
    { t: "n", f: `MAX(${firstQCol}29:${lastQCol}29)`, z: "0.0" },
    "—",
  ]);

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary["!cols"] = [
    { wch: 34 },
    { wch: 18 },
    ...quotes.map(() => ({ wch: 30 })),
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Resumen Comparativo");

  // =========================================================================
  // SHEET 2: Partidas Unitarias
  // =========================================================================
  const itemRows: Array<Array<string | number | XLSX.CellObject>> = [
    ["DETALLE DE PARTIDAS UNITARIAS"],
    [],
    [
      "Proveedor",
      "Código",
      "Descripción",
      "Cantidad",
      "Unidad",
      "Precio Unitario",
      "Subtotal Partida",
      "Pág. PDF",
      "Notas",
    ],
  ];

  let rowNum = 4;
  for (const quote of quotes) {
    for (const item of quote.line_items) {
      itemRows.push([
        quote.provider_name,
        item.code || "—",
        item.description,
        item.quantity,
        item.unit,
        { t: "n", v: item.unit_price, z: currFmt },
        { t: "n", f: `ROUND(D${rowNum}*F${rowNum},2)`, z: currFmt },
        item.page_ref ?? "—",
        item.notes || "",
      ]);
      rowNum += 1;
    }
  }

  if (rowNum > 4) {
    itemRows.push([
      "",
      "",
      "",
      "",
      "",
      "SUMA TOTAL PARTIDAS",
      { t: "n", f: `SUM(G4:G${rowNum - 1})`, z: currFmt },
      "",
      "",
    ]);
  }

  const wsItems = XLSX.utils.aoa_to_sheet(itemRows);
  wsItems["!cols"] = [
    { wch: 28 },
    { wch: 14 },
    { wch: 44 },
    { wch: 10 },
    { wch: 10 },
    { wch: 18 },
    { wch: 18 },
    { wch: 10 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsItems, "Partidas Unitarias");

  // =========================================================================
  // SHEET 3: Hallazgos y Riesgos
  // =========================================================================
  const severityLabels: Record<string, string> = {
    high: "ALTA",
    medium: "MEDIA",
    low: "BAJA",
  };
  const categoryLabels: Record<string, string> = {
    exclusion: "Exclusión de Alcance",
    penalty: "Penalidad / SLA",
    missing_clause: "Cláusula Faltante",
    commercial: "Condición Comercial",
    technical: "Riesgo Técnico",
  };

  const riskRows: Array<Array<string | number>> = [
    ["REGISTRO DE HALLAZGOS CONTRACTUALES, EXCLUSIONES Y RIESGOS"],
    [],
    [
      "Severidad",
      "Proveedor",
      "Categoría",
      "Hallazgo / Cláusula",
      "Detalle e Impacto",
      "Documento PDF",
      "Página",
    ],
    ...audit.risk_findings.map((f) => [
      severityLabels[f.severity] ?? f.severity.toUpperCase(),
      f.provider_name,
      categoryLabels[f.category] ?? f.category,
      f.title,
      f.description,
      f.document_name,
      f.page_ref ? `pág. ${f.page_ref}` : "General",
    ]),
  ];

  const wsRisks = XLSX.utils.aoa_to_sheet(riskRows);
  wsRisks["!cols"] = [
    { wch: 12 },
    { wch: 28 },
    { wch: 22 },
    { wch: 38 },
    { wch: 56 },
    { wch: 34 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRisks, "Hallazgos y Riesgos");

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  XLSX.writeFile(wb, `DocAudit_Comparativo_${stamp}.xlsx`);
}
