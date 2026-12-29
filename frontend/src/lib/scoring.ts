import type {
  CompareResponse,
  CurrencyCode,
  QuoteRecord,
  ScoringWeights,
  SummaryMetrics,
} from "@/types/audit";

export const DEFAULT_WEIGHTS: ScoringWeights = {
  price: 45,
  delivery: 25,
  warranty: 20,
  risk: 10,
};

export interface WeightPreset {
  id: string;
  label: string;
  description: string;
  weights: ScoringWeights;
}

export const WEIGHT_PRESETS: WeightPreset[] = [
  {
    id: "balanced",
    label: "Equilibrado",
    description: "Estándar comité de compras",
    weights: { price: 45, delivery: 25, warranty: 20, risk: 10 },
  },
  {
    id: "cost",
    label: "Ahorro CAPEX",
    description: "Prioriza menor precio total",
    weights: { price: 65, delivery: 15, warranty: 10, risk: 10 },
  },
  {
    id: "zero-risk",
    label: "Misión Crítica",
    description: "Prioriza garantía y bajo riesgo",
    weights: { price: 25, delivery: 15, warranty: 30, risk: 30 },
  },
  {
    id: "urgent",
    label: "Entrega Urgente",
    description: "Prioriza menor plazo en días",
    weights: { price: 30, delivery: 45, warranty: 15, risk: 10 },
  },
];

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeWeights(weights: ScoringWeights): ScoringWeights {
  const sum =
    weights.price + weights.delivery + weights.warranty + weights.risk;
  if (sum <= 0) {
    return { price: 0.45, delivery: 0.25, warranty: 0.2, risk: 0.1 };
  }
  return {
    price: weights.price / sum,
    delivery: weights.delivery / sum,
    warranty: weights.warranty / sum,
    risk: weights.risk / sum,
  };
}

/**
 * Deterministic client-side mirror of the DuckDB SQL window-function scoring engine.
 * Allows 60fps real-time slider recalculation in both Demo Mode and Live API Mode.
 */
export function recalculateAuditScores(
  audit: CompareResponse,
  weights: ScoringWeights
): CompareResponse {
  const norm = normalizeWeights(weights);
  const quotes = audit.quotes;

  if (quotes.length === 0) {
    return { ...audit, weights };
  }

  const positiveTotals = quotes
    .map((q) => q.total_with_igv)
    .filter((v) => v > 0);
  const minTotal = positiveTotals.length > 0 ? Math.min(...positiveTotals) : 0;

  const positiveDeliveries = quotes
    .map((q) => q.delivery_days)
    .filter((v) => v > 0);
  const minDelivery =
    positiveDeliveries.length > 0 ? Math.min(...positiveDeliveries) : 0;

  const maxWarranty = Math.max(...quotes.map((q) => q.warranty_months), 0);

  const rescored: QuoteRecord[] = quotes.map((quote) => {
    const priceScore =
      quote.total_with_igv > 0 && minTotal > 0
        ? round2(Math.min(100, (minTotal / quote.total_with_igv) * 100))
        : 100;

    const deliveryScore =
      quote.delivery_days > 0 && minDelivery > 0
        ? round2(Math.min(100, (minDelivery / quote.delivery_days) * 100))
        : 100;

    const warrantyScore =
      maxWarranty > 0
        ? round2(Math.min(100, (quote.warranty_months / maxWarranty) * 100))
        : 100;

    const riskScore = round2(Math.max(0, Math.min(100, 100 - quote.risk_index)));

    const weightedPrice = round2(priceScore * norm.price);
    const weightedDelivery = round2(deliveryScore * norm.delivery);
    const weightedWarranty = round2(warrantyScore * norm.warranty);
    const weightedRisk = round2(riskScore * norm.risk);
    const totalScore = round2(
      weightedPrice + weightedDelivery + weightedWarranty + weightedRisk
    );

    return {
      ...quote,
      scores: {
        price_score: priceScore,
        delivery_score: deliveryScore,
        warranty_score: warrantyScore,
        risk_score: riskScore,
        weighted_price: weightedPrice,
        weighted_delivery: weightedDelivery,
        weighted_warranty: weightedWarranty,
        weighted_risk: weightedRisk,
        total_score: totalScore,
      },
    };
  });

  // Compute rank (preserving original order option or sorting by rank)
  const rankedOrder = [...rescored].sort((a, b) => {
    if (b.scores.total_score !== a.scores.total_score) {
      return b.scores.total_score - a.scores.total_score;
    }
    return a.total_with_igv - b.total_with_igv;
  });

  const rankById = new Map<string, number>();
  rankedOrder.forEach((q, index) => {
    rankById.set(q.id, index + 1);
  });

  const recommendedId = rankedOrder[0]?.id ?? "";

  const updatedQuotes = rescored
    .map((q) => {
      const rank = rankById.get(q.id) ?? 1;
      return {
        ...q,
        rank,
        is_recommended: q.id === recommendedId,
      };
    })
    .sort((a, b) => a.rank - b.rank);

  const totals = updatedQuotes.map((q) => q.total_with_igv);
  const lowestTotal = round2(Math.min(...totals));
  const highestTotal = round2(Math.max(...totals));
  const averageTotal = round2(
    totals.reduce((acc, v) => acc + v, 0) / totals.length
  );

  const summaryMetrics: SummaryMetrics = {
    lowest_total: lowestTotal,
    highest_total: highestTotal,
    average_total: averageTotal,
    potential_savings: round2(highestTotal - lowestTotal),
    fastest_delivery_days: Math.min(...updatedQuotes.map((q) => q.delivery_days)),
    longest_warranty_months: Math.max(
      ...updatedQuotes.map((q) => q.warranty_months)
    ),
    total_risk_findings: audit.risk_findings.length,
    high_severity_findings: audit.risk_findings.filter(
      (f) => f.severity === "high"
    ).length,
  };

  return {
    ...audit,
    weights,
    quotes: updatedQuotes,
    recommended_quote_id: recommendedId,
    summary_metrics: summaryMetrics,
  };
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "USD"
): string {
  const symbol = currency === "PEN" ? "S/ " : currency === "EUR" ? "€" : "$";
  const formatted = new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${symbol}${formatted}`;
}
