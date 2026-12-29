"use client";

import {
  AlertTriangle,
  Award,
  BadgeDollarSign,
  TrendingDown,
} from "lucide-react";
import type { CompareResponse } from "@/types/audit";
import { formatCurrency } from "@/lib/scoring";

interface ExecutiveSummaryCardsProps {
  audit: CompareResponse;
}

export function ExecutiveSummaryCards({ audit }: ExecutiveSummaryCardsProps) {
  const winner =
    audit.quotes.find((q) => q.id === audit.recommended_quote_id) ??
    audit.quotes[0];

  const { summary_metrics: m, base_currency: curr } = audit;

  const diffVsAvg =
    winner && m.average_total > 0
      ? ((winner.total_with_igv - m.average_total) / m.average_total) * 100
      : 0;

  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* Recommended Provider (Emerald Highlight) */}
      <div className="relative overflow-hidden rounded-xl border border-emerald-200 bg-white p-5 shadow-xs">
        <div className="absolute inset-x-0 top-0 h-1 bg-[#059669]" />
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
            <Award className="h-3.5 w-3.5 text-[#059669]" />
            Proveedor Recomendado
          </span>
          <span className="rounded-md bg-emerald-600 px-2 py-0.5 font-mono text-xs font-semibold text-white tabular-nums">
            {winner ? `${winner.scores.total_score.toFixed(1)}/100` : "—"}
          </span>
        </div>
        <p className="mt-3 truncate text-base font-semibold text-[#0F172A]">
          {winner?.provider_name ?? "—"}
        </p>
        <div className="mt-1.5 flex items-center justify-between text-xs text-[#475569]">
          <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
            {winner ? formatCurrency(winner.total_with_igv, curr) : "—"}
          </span>
          <span className="font-mono text-[11px] text-emerald-700 tabular-nums">
            {diffVsAvg <= 0
              ? `${diffVsAvg.toFixed(1)}% vs prom.`
              : `+${diffVsAvg.toFixed(1)}% vs prom.`}
          </span>
        </div>
      </div>

      {/* Lowest Price */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#475569]">
            Menor Precio Total (inc. IGV)
          </span>
          <BadgeDollarSign className="h-4 w-4 text-[#334155]" />
        </div>
        <p className="mt-2.5 font-mono text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
          {formatCurrency(m.lowest_total, curr)}
        </p>
        <p className="mt-1.5 text-xs text-[#475569]">
          Promedio del proceso:{" "}
          <span className="font-mono font-medium text-[#334155] tabular-nums">
            {formatCurrency(m.average_total, curr)}
          </span>
        </p>
      </div>

      {/* Spread / Potential Savings */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#475569]">
            Brecha Económica (Máx vs Mín)
          </span>
          <TrendingDown className="h-4 w-4 text-[#059669]" />
        </div>
        <p className="mt-2.5 font-mono text-2xl font-semibold tracking-tight text-[#059669] tabular-nums">
          {formatCurrency(m.potential_savings, curr)}
        </p>
        <p className="mt-1.5 text-xs text-[#475569]">
          Mejor plazo:{" "}
          <span className="font-mono font-medium text-[#0F172A] tabular-nums">
            {m.fastest_delivery_days} días
          </span>{" "}
          · Máx. garantía:{" "}
          <span className="font-mono font-medium text-[#0F172A] tabular-nums">
            {m.longest_warranty_months} m
          </span>
        </p>
      </div>

      {/* Contractual Risks */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#475569]">
            Hallazgos y Riesgos Detectados
          </span>
          <AlertTriangle
            className={`h-4 w-4 ${
              m.high_severity_findings > 0 ? "text-[#DC2626]" : "text-[#D97706]"
            }`}
          />
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <p className="font-mono text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {m.total_risk_findings}
          </p>
          {m.high_severity_findings > 0 && (
            <span className="rounded-full bg-red-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#DC2626] tabular-nums">
              {m.high_severity_findings} críticos
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs text-[#475569]">
          Exclusiones, penalidades ausentes y condiciones comerciales
        </p>
      </div>
    </section>
  );
}
