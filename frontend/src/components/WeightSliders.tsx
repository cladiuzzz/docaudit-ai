"use client";

import { SlidersHorizontal } from "lucide-react";
import type { ScoringWeights } from "@/types/audit";
import { WEIGHT_PRESETS, normalizeWeights } from "@/lib/scoring";

interface WeightSlidersProps {
  weights: ScoringWeights;
  onChange: (next: ScoringWeights) => void;
}

const CRITERIA: Array<{
  key: keyof ScoringWeights;
  label: string;
  helper: string;
}> = [
  {
    key: "price",
    label: "Precio Total (con IGV)",
    helper: "Premia la oferta más competitiva",
  },
  {
    key: "delivery",
    label: "Plazo de Entrega",
    helper: "Premia menor tiempo en días",
  },
  {
    key: "warranty",
    label: "Garantía Técnica",
    helper: "Premia mayor cobertura en meses",
  },
  {
    key: "risk",
    label: "Riesgo Contractual",
    helper: "Penaliza exclusiones y falta de SLA",
  },
];

export function WeightSliders({ weights, onChange }: WeightSlidersProps) {
  const rawTotal =
    weights.price + weights.delivery + weights.warranty + weights.risk;
  const normalized = normalizeWeights(weights);

  const handleSliderChange = (key: keyof ScoringWeights, value: number) => {
    const next = { ...weights, [key]: value };
    const nextSum = next.price + next.delivery + next.warranty + next.risk;
    if (nextSum <= 0) return;
    onChange(next);
  };

  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F8FAFC] text-[#334155] ring-1 ring-[#E2E8F0]">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Ponderación de Comité en Tiempo Real
            </h2>
            <p className="text-xs text-[#475569]">
              Ajusta la prioridad de cada criterio para recalcular al instante el puntaje (0–100) y el proveedor ganador
            </p>
          </div>
        </div>

        {/* Preset Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {WEIGHT_PRESETS.map((preset) => {
            const isActive =
              preset.weights.price === weights.price &&
              preset.weights.delivery === weights.delivery &&
              preset.weights.warranty === weights.warranty &&
              preset.weights.risk === weights.risk;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange({ ...preset.weights })}
                title={preset.description}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? "border-[#059669] bg-emerald-50 text-emerald-800"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders Grid */}
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {CRITERIA.map((item) => {
          const effectivePct = Math.round(normalized[item.key] * 100);
          return (
            <div
              key={item.key}
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`slider-${item.key}`}
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  {item.label}
                </label>
                <span className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold text-[#059669] ring-1 ring-[#E2E8F0] tabular-nums">
                  {effectivePct}%
                </span>
              </div>
              <input
                id={`slider-${item.key}`}
                type="range"
                min={0}
                max={80}
                step={5}
                value={weights[item.key]}
                onChange={(e) =>
                  handleSliderChange(item.key, Number(e.target.value))
                }
                className="audit-slider mt-3 w-full"
              />
              <p className="mt-2 text-[11px] text-[#475569]">{item.helper}</p>
            </div>
          );
        })}
      </div>

      {rawTotal !== 100 && (
        <p className="mt-3 text-[11px] text-[#475569]">
          Nota: Los pesos se normalizan automáticamente a 100% efectivo (suma de sliders actual:{" "}
          <span className="font-mono font-medium tabular-nums">{rawTotal}</span>).
        </p>
      )}
    </section>
  );
}
