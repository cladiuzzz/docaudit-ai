export type CurrencyCode = "USD" | "PEN" | "EUR";

export type RiskCategory =
  | "exclusion"
  | "penalty"
  | "missing_clause"
  | "commercial"
  | "technical";

export type RiskSeverity = "high" | "medium" | "low";

export interface PageText {
  page_number: number;
  text: string;
}

export interface QuoteLineItem {
  code: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  subtotal: number;
  page_ref: number | null;
  notes: string;
}

export interface RiskFinding {
  id: string;
  provider_name: string;
  document_name: string;
  category: RiskCategory;
  severity: RiskSeverity;
  title: string;
  description: string;
  page_ref: number | null;
}

export interface ScoringWeights {
  price: number;
  delivery: number;
  warranty: number;
  risk: number;
}

export interface ScoreBreakdown {
  price_score: number;
  delivery_score: number;
  warranty_score: number;
  risk_score: number;
  weighted_price: number;
  weighted_delivery: number;
  weighted_warranty: number;
  weighted_risk: number;
  total_score: number;
}

export interface QuoteRecord {
  id: string;
  file_name: string;
  page_count: number;
  provider_name: string;
  tax_id: string;
  currency: CurrencyCode;
  subtotal: number;
  igv_rate: number;
  igv_amount: number;
  total_with_igv: number;
  delivery_days: number;
  payment_terms: string;
  warranty_months: number;
  offer_validity_days: number;
  penalties_summary: string;
  exclusions: string[];
  missing_clauses: string[];
  risk_index: number;
  risk_findings: RiskFinding[];
  line_items: QuoteLineItem[];
  executive_summary: string;
  confidence_score: number;
  scores: ScoreBreakdown;
  rank: number;
  is_recommended: boolean;
}

export interface SummaryMetrics {
  lowest_total: number;
  highest_total: number;
  average_total: number;
  potential_savings: number;
  fastest_delivery_days: number;
  longest_warranty_months: number;
  total_risk_findings: number;
  high_severity_findings: number;
}

export interface DocumentContext {
  file_name: string;
  provider_name: string;
  pages: PageText[];
}

export interface CompareResponse {
  audit_id: string;
  project_title: string;
  created_at: string;
  base_currency: CurrencyCode;
  weights: ScoringWeights;
  quotes: QuoteRecord[];
  recommended_quote_id: string;
  risk_findings: RiskFinding[];
  summary_metrics: SummaryMetrics;
  documents: DocumentContext[];
}

export interface ChatCitation {
  document_name: string;
  page: number;
  excerpt: string;
}

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: ChatCitation[];
  model_used?: string;
  timestamp: string;
}
