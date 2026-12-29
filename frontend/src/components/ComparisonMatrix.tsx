"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Award,
  CheckCircle2,
  FileText,
  Layers,
  ShieldAlert,
  Table2,
} from "lucide-react";
import type { CompareResponse, QuoteRecord, RiskSeverity } from "@/types/audit";
import { formatCurrency } from "@/lib/scoring";

interface ComparisonMatrixProps {
  audit: CompareResponse;
}

type MatrixTab = "matrix" | "items" | "risks";

function severityBadge(severity: RiskSeverity) {
  if (severity === "high") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#DC2626] ring-1 ring-red-200">
        <AlertOctagon className="h-3 w-3" />
        Alta
      </span>
    );
  }
  if (severity === "medium") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#D97706] ring-1 ring-amber-200">
        <AlertTriangle className="h-3 w-3" />
        Media
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#059669] ring-1 ring-emerald-200">
      <CheckCircle2 className="h-3 w-3" />
      Baja
    </span>
  );
}

const CATEGORY_LABELS: Record<string, string> = {
  exclusion: "Exclusión de alcance",
  penalty: "Penalidad / SLA",
  missing_clause: "Cláusula faltante",
  commercial: "Condición comercial",
  technical: "Riesgo técnico",
};

export function ComparisonMatrix({ audit }: ComparisonMatrixProps) {
  const [activeTab, setActiveTab] = useState<MatrixTab>("matrix");
  const { quotes, base_currency: curr, risk_findings: findings } = audit;

  const minSubtotal = Math.min(...quotes.map((q) => q.subtotal));
  const minTotal = Math.min(...quotes.map((q) => q.total_with_igv));
  const minDelivery = Math.min(...quotes.map((q) => q.delivery_days));
  const maxWarranty = Math.max(...quotes.map((q) => q.warranty_months));
  const maxValidity = Math.max(...quotes.map((q) => q.offer_validity_days));
  const minRisk = Math.min(...quotes.map((q) => q.risk_index));
  const maxScore = Math.max(...quotes.map((q) => q.scores.total_score));

  const bestCellClass =
    "bg-emerald-50/80 text-emerald-900 font-semibold ring-1 ring-inset ring-emerald-200/80";

  const renderRiskBadge = (quote: QuoteRecord) => {
    if (quote.risk_index >= 50) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#DC2626] ring-1 ring-red-200 tabular-nums">
          {quote.risk_index.toFixed(0)} / 100 · Alto
        </span>
      );
    }
    if (quote.risk_index >= 25) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#D97706] ring-1 ring-amber-200 tabular-nums">
          {quote.risk_index.toFixed(0)} / 100 · Medio
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#059669] ring-1 ring-emerald-200 tabular-nums">
        {quote.risk_index.toFixed(0)} / 100 · Bajo
      </span>
    );
  };

  return (
    <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
      {/* Header & Tabs */}
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Cuadro Comparativo Normalizado
          </h2>
          <p className="text-xs text-[#475569]">
            Resaltado automático en esmeralda para el mejor valor de cada fila y alertas de riesgo contractual
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("matrix")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "matrix"
                ? "bg-white text-[#0F172A] shadow-2xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span>Matriz Ejecutiva</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("items")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "items"
                ? "bg-white text-[#0F172A] shadow-2xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Partidas Unitarias</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("risks")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "risks"
                ? "bg-white text-[#0F172A] shadow-2xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Hallazgos ({findings.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: EXECUTIVE MATRIX */}
      {activeTab === "matrix" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <th className="w-56 px-5 py-3.5 text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                  Criterio / Dimensión
                </th>
                {quotes.map((quote) => (
                  <th
                    key={quote.id}
                    className={`px-5 py-3.5 align-top ${
                      quote.is_recommended ? "bg-emerald-50/50" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-[#0F172A]">
                            {quote.provider_name}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] font-normal text-[#475569] tabular-nums">
                          RUC: {quote.tax_id}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-normal text-[#475569]">
                          <FileText className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{quote.file_name}</span>
                        </p>
                      </div>
                      {quote.is_recommended ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#059669] px-2.5 py-1 text-[10px] font-semibold text-white">
                          <Award className="h-3 w-3" />
                          #1 Ganador
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#475569] tabular-nums">
                          #{quote.rank}
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E2E8F0]">
              {/* Weighted Total Score */}
              <tr className="bg-[#F8FAFC]/60">
                <td className="px-5 py-3.5 font-semibold text-[#0F172A]">
                  Puntaje Ponderado Total
                </td>
                {quotes.map((q) => {
                  const isBest = q.scores.total_score === maxScore;
                  return (
                    <td
                      key={q.id}
                      className={`px-5 py-3.5 font-mono tabular-nums ${
                        isBest ? bestCellClass : "text-[#0F172A]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-bold">
                          {q.scores.total_score.toFixed(1)}
                          <span className="text-xs font-normal text-[#475569]">
                            {" "}
                            / 100
                          </span>
                        </span>
                        {isBest && (
                          <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            Mejor Puntaje
                          </span>
                        )}
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isBest ? "bg-[#059669]" : "bg-[#334155]"
                          }`}
                          style={{
                            width: `${Math.min(100, q.scores.total_score)}%`,
                          }}
                        />
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Subtotal */}
              <tr>
                <td className="px-5 py-3 font-medium text-[#334155]">
                  Subtotal (sin IGV)
                </td>
                {quotes.map((q) => {
                  const isBest = q.subtotal === minSubtotal;
                  return (
                    <td
                      key={q.id}
                      className={`px-5 py-3 font-mono tabular-nums ${
                        isBest ? bestCellClass : "text-[#0F172A]"
                      }`}
                    >
                      {formatCurrency(q.subtotal, curr)}
                    </td>
                  );
                })}
              </tr>

              {/* IGV 18% */}
              <tr>
                <td className="px-5 py-3 font-medium text-[#334155]">
                  IGV (18%)
                </td>
                {quotes.map((q) => (
                  <td
                    key={q.id}
                    className="px-5 py-3 font-mono text-[#475569] tabular-nums"
                  >
                    {formatCurrency(q.igv_amount, curr)}
                  </td>
                ))}
              </tr>

              {/* Total con IGV */}
              <tr className="bg-[#F8FAFC]/50">
                <td className="px-5 py-3.5 font-semibold text-[#0F172A]">
                  Total Incluido IGV (18%)
                </td>
                {quotes.map((q) => {
                  const isBest = q.total_with_igv === minTotal;
                  return (
                    <td
                      key={q.id}
                      className={`px-5 py-3.5 font-mono text-sm tabular-nums ${
                        isBest ? bestCellClass : "font-semibold text-[#0F172A]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>{formatCurrency(q.total_with_igv, curr)}</span>
                        {isBest && (
                          <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-emerald-800">
                            Menor Precio
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Plazo de entrega */}
              <tr>
                <td className="px-5 py-3 font-medium text-[#334155]">
                  Plazo de Entrega
                </td>
                {quotes.map((q) => {
                  const isBest = q.delivery_days === minDelivery;
                  return (
                    <td
                      key={q.id}
                      className={`px-5 py-3 font-mono tabular-nums ${
                        isBest ? bestCellClass : "text-[#0F172A]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>{q.delivery_days} días calendario</span>
                        {isBest && (
                          <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-emerald-800">
                            Más Rápido
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Garantía */}
              <tr>
                <td className="px-5 py-3 font-medium text-[#334155]">
                  Garantía Técnica
                </td>
                {quotes.map((q) => {
                  const isBest = q.warranty_months === maxWarranty;
                  return (
                    <td
                      key={q.id}
                      className={`px-5 py-3 font-mono tabular-nums ${
                        isBest ? bestCellClass : "text-[#0F172A]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>{q.warranty_months} meses</span>
                        {isBest && (
                          <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-emerald-800">
                            Mayor Cobertura
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Validez de Oferta */}
              <tr>
                <td className="px-5 py-3 font-medium text-[#334155]">
                  Validez de Oferta
                </td>
                {quotes.map((q) => {
                  const isBest = q.offer_validity_days === maxValidity;
                  return (
                    <td
                      key={q.id}
                      className={`px-5 py-3 font-mono tabular-nums ${
                        isBest ? bestCellClass : "text-[#475569]"
                      }`}
                    >
                      {q.offer_validity_days} días
                    </td>
                  );
                })}
              </tr>

              {/* Condiciones de pago */}
              <tr>
                <td className="px-5 py-3 font-medium text-[#334155]">
                  Condiciones de Pago
                </td>
                {quotes.map((q) => (
                  <td
                    key={q.id}
                    className="px-5 py-3 leading-relaxed text-[#334155]"
                  >
                    {q.payment_terms}
                  </td>
                ))}
              </tr>

              {/* Penalidades */}
              <tr>
                <td className="px-5 py-3 font-medium text-[#334155]">
                  Penalidades y SLA
                </td>
                {quotes.map((q) => {
                  const lacksPenalty =
                    q.penalties_summary.toLowerCase().includes("no acepta") ||
                    q.penalties_summary.toLowerCase().includes("no se especifican");
                  return (
                    <td
                      key={q.id}
                      className={`px-5 py-3 leading-relaxed ${
                        lacksPenalty
                          ? "bg-red-50/50 text-[#DC2626]"
                          : "text-[#334155]"
                      }`}
                    >
                      {q.penalties_summary}
                    </td>
                  );
                })}
              </tr>

              {/* Índice de Riesgo Contractual */}
              <tr>
                <td className="px-5 py-3 font-medium text-[#334155]">
                  Nivel de Riesgo Contractual
                </td>
                {quotes.map((q) => {
                  const isBest = q.risk_index === minRisk;
                  return (
                    <td
                      key={q.id}
                      className={`px-5 py-3 ${isBest ? "bg-emerald-50/40" : ""}`}
                    >
                      {renderRiskBadge(q)}
                    </td>
                  );
                })}
              </tr>

              {/* Exclusiones & Cláusulas Faltantes */}
              <tr>
                <td className="px-5 py-3.5 align-top font-medium text-[#334155]">
                  Exclusiones y Cláusulas Faltantes
                </td>
                {quotes.map((q) => {
                  const hasAlerts =
                    q.exclusions.length > 0 || q.missing_clauses.length > 0;
                  return (
                    <td key={q.id} className="px-5 py-3.5 align-top">
                      {!hasAlerts ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                          Sin exclusiones ni vacíos contractuales
                        </span>
                      ) : (
                        <div className="space-y-2">
                          {q.exclusions.length > 0 && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
                              <p className="text-[11px] font-semibold text-[#D97706]">
                                Exclusiones ({q.exclusions.length})
                              </p>
                              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-amber-950">
                                {q.exclusions.map((ex, idx) => (
                                  <li key={idx}>{ex}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {q.missing_clauses.length > 0 && (
                            <div className="rounded-lg border border-red-200 bg-red-50/70 p-2.5">
                              <p className="text-[11px] font-semibold text-[#DC2626]">
                                Cláusulas Faltantes ({q.missing_clauses.length})
                              </p>
                              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-red-950">
                                {q.missing_clauses.map((mc, idx) => (
                                  <li key={idx}>{mc}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Executive Summary */}
              <tr>
                <td className="px-5 py-3.5 align-top font-medium text-[#334155]">
                  Veredicto Ejecutivo IA
                </td>
                {quotes.map((q) => (
                  <td
                    key={q.id}
                    className="px-5 py-3.5 align-top leading-relaxed text-[#475569]"
                  >
                    {q.executive_summary}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: UNIT LINE ITEMS */}
      {activeTab === "items" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                <th className="px-5 py-3">Proveedor</th>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Descripción de Partida</th>
                <th className="px-4 py-3 text-right">Cant.</th>
                <th className="px-4 py-3 text-right">P. Unitario</th>
                <th className="px-4 py-3 text-right">Subtotal</th>
                <th className="px-4 py-3 text-center">Cita</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {quotes.flatMap((quote) =>
                quote.line_items.map((item, idx) => (
                  <tr
                    key={`${quote.id}-${idx}`}
                    className="transition hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3 font-semibold text-[#0F172A]">
                      {quote.provider_name}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#475569]">
                      {item.code || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#0F172A]">
                        {item.description}
                      </p>
                      {item.notes && (
                        <p className="mt-0.5 text-[11px] text-[#475569]">
                          {item.notes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[#334155] tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[#334155] tabular-nums">
                      {formatCurrency(item.unit_price, curr)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                      {formatCurrency(item.subtotal, curr)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="rounded bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] text-[#475569] ring-1 ring-[#E2E8F0]">
                        {item.page_ref ? `pág. ${item.page_ref}` : "—"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: RISKS & FINDINGS */}
      {activeTab === "risks" && (
        <div className="divide-y divide-[#E2E8F0]">
          {findings.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#475569]">
              No se detectaron alertas ni hallazgos contractuales críticos.
            </div>
          ) : (
            findings.map((finding) => (
              <div
                key={finding.id}
                className="flex flex-col gap-2 px-5 py-4 transition hover:bg-[#F8FAFC] sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {severityBadge(finding.severity)}
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#334155]">
                      {CATEGORY_LABELS[finding.category] ?? finding.category}
                    </span>
                    <span className="text-xs font-semibold text-[#0F172A]">
                      {finding.provider_name}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {finding.title}
                  </p>
                  <p className="text-xs leading-relaxed text-[#475569]">
                    {finding.description}
                  </p>
                </div>
                <div className="shrink-0 sm:text-right">
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] text-[#334155]">
                    <FileText className="h-3 w-3 text-slate-400" />
                    {finding.document_name}
                    {finding.page_ref ? `, pág. ${finding.page_ref}` : ""}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
