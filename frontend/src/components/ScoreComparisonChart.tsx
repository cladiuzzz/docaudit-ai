"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import type { CompareResponse } from "@/types/audit";
import { formatCurrency } from "@/lib/scoring";

interface ScoreComparisonChartProps {
  audit: CompareResponse;
}

type ChartMode = "scores" | "cost";

export function ScoreComparisonChart({ audit }: ScoreComparisonChartProps) {
  const [mode, setMode] = useState<ChartMode>("scores");

  const shortName = (name: string) =>
    name.length > 22 ? `${name.slice(0, 20)}…` : name;

  const scoreData = audit.quotes.map((q) => ({
    name: shortName(q.provider_name),
    fullName: q.provider_name,
    Precio: q.scores.weighted_price,
    Plazo: q.scores.weighted_delivery,
    Garantía: q.scores.weighted_warranty,
    Riesgo: q.scores.weighted_risk,
    Total: q.scores.total_score,
  }));

  const costData = audit.quotes.map((q) => ({
    name: shortName(q.provider_name),
    fullName: q.provider_name,
    Subtotal: q.subtotal,
    "IGV (18%)": q.igv_amount,
    Total: q.total_with_igv,
  }));

  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F8FAFC] text-[#334155] ring-1 ring-[#E2E8F0]">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Comparativo Visual de Proveedores
            </h2>
            <p className="text-xs text-[#475569]">
              {mode === "scores"
                ? "Desglose apilado del puntaje ponderado (0–100) según tus sliders"
                : `Descomposición del monto total ofertado (${audit.base_currency}, Subtotal + IGV 18%)`}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setMode("scores")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              mode === "scores"
                ? "bg-white text-[#0F172A] shadow-2xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            Puntaje Ponderado
          </button>
          <button
            type="button"
            onClick={() => setMode("cost")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              mode === "cost"
                ? "bg-white text-[#0F172A] shadow-2xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            Costo Total + IGV
          </button>
        </div>
      </div>

      <div className="mt-5 h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === "scores" ? (
            <BarChart
              data={scoreData}
              margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
              barSize={44}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="name"
                tick={{ fill: "#334155", fontSize: 12, fontWeight: 500 }}
                axisLine={{ stroke: "#CBD5E1" }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: "#475569", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "#F8FAFC" }}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E2E8F0",
                  borderRadius: "10px",
                  fontSize: "12px",
                  boxShadow: "0 4px 14px rgba(15,23,42,0.08)",
                }}
                formatter={(value: number | string) => [
                  `${Number(value).toFixed(1)} pts`,
                ]}
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
              <Bar dataKey="Precio" stackId="a" fill="#059669" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Plazo" stackId="a" fill="#334155" />
              <Bar dataKey="Garantía" stackId="a" fill="#0EA5E9" />
              <Bar
                dataKey="Riesgo"
                stackId="a"
                fill="#D97706"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          ) : (
            <BarChart
              data={costData}
              margin={{ top: 10, right: 16, left: 16, bottom: 8 }}
              barSize={48}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2E8F0"
              />
              <XAxis
                dataKey="name"
                tick={{ fill: "#334155", fontSize: 12, fontWeight: 500 }}
                axisLine={{ stroke: "#CBD5E1" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#475569", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) =>
                  `${audit.base_currency === "PEN" ? "S/" : "$"}${(v / 1000).toFixed(0)}k`
                }
              />
              <Tooltip
                cursor={{ fill: "#F8FAFC" }}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "#E2E8F0",
                  borderRadius: "10px",
                  fontSize: "12px",
                  boxShadow: "0 4px 14px rgba(15,23,42,0.08)",
                }}
                formatter={(value: number | string) => [
                  formatCurrency(Number(value), audit.base_currency),
                ]}
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
              <Bar dataKey="Subtotal" stackId="cost" fill="#334155" />
              <Bar
                dataKey="IGV (18%)"
                stackId="cost"
                fill="#059669"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
