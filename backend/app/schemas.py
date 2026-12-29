from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class PageText(BaseModel):
    page_number: int = Field(..., ge=1, description="1-indexed PDF page number")
    text: str = Field(default="", description="Extracted text content for the page")


class QuoteLineItem(BaseModel):
    code: str = Field(default="", description="SKU, partida code, or item identifier")
    description: str = Field(..., description="Normalized item or line description")
    quantity: float = Field(default=1.0, ge=0)
    unit: str = Field(default="UND", description="Unit of measure (UND, GLB, MES, etc.)")
    unit_price: float = Field(default=0.0, ge=0)
    subtotal: float = Field(default=0.0, ge=0)
    page_ref: int | None = Field(default=None, ge=1)
    notes: str = Field(default="")


class RiskFinding(BaseModel):
    id: str = Field(default="")
    provider_name: str = Field(default="")
    document_name: str = Field(default="")
    category: Literal["exclusion", "penalty", "missing_clause", "commercial", "technical"] = "exclusion"
    severity: Literal["high", "medium", "low"] = "medium"
    title: str = Field(..., description="Short executive title of the risk or finding")
    description: str = Field(..., description="Detailed impact explanation")
    page_ref: int | None = Field(default=None, ge=1)


class ExtractedQuote(BaseModel):
    """Strict Pydantic schema enforced via Gemini Structured Outputs."""

    provider_name: str = Field(..., description="Legal or commercial name of the vendor")
    tax_id: str = Field(default="No especificado", description="RUC, Tax ID, NIT, or NIF")
    currency: Literal["USD", "PEN", "EUR"] = Field(default="USD")
    subtotal: float = Field(..., ge=0, description="Net amount before IGV/VAT")
    igv_rate: float = Field(default=0.18, ge=0, le=0.5, description="Tax rate (default 0.18 for 18% IGV)")
    igv_amount: float = Field(..., ge=0, description="Tax amount (18% IGV)")
    total_with_igv: float = Field(..., ge=0, description="Total amount including IGV")
    delivery_days: int = Field(..., ge=0, description="Delivery or implementation lead time in calendar days")
    payment_terms: str = Field(..., description="Payment milestones and terms")
    warranty_months: int = Field(..., ge=0, description="Warranty duration in months")
    offer_validity_days: int = Field(default=30, ge=0, description="Quote validity in calendar days")
    penalties_summary: str = Field(
        default="No se especifican penalidades por retraso o incumplimiento SLA.",
        description="Summary of penalties or SLA liquidated damages",
    )
    exclusions: list[str] = Field(
        default_factory=list,
        description="Explicit exclusions or out-of-scope items",
    )
    missing_clauses: list[str] = Field(
        default_factory=list,
        description="Critical contractual clauses missing from the quote/TDR",
    )
    risk_index: float = Field(
        default=25.0,
        ge=0,
        le=100,
        description="Contractual and operational risk index from 0 (no risk) to 100 (critical risk)",
    )
    risk_findings: list[RiskFinding] = Field(default_factory=list)
    line_items: list[QuoteLineItem] = Field(default_factory=list)
    executive_summary: str = Field(
        default="",
        description="Concise executive assessment of this vendor proposal",
    )
    confidence_score: float = Field(default=0.92, ge=0.0, le=1.0)


class ScoringWeights(BaseModel):
    price: float = Field(default=45.0, ge=0, le=100)
    delivery: float = Field(default=25.0, ge=0, le=100)
    warranty: float = Field(default=20.0, ge=0, le=100)
    risk: float = Field(default=10.0, ge=0, le=100)

    @model_validator(mode="after")
    def validate_total_positive(self) -> "ScoringWeights":
        total = self.price + self.delivery + self.warranty + self.risk
        if total <= 0:
            raise ValueError("La suma de los pesos de ponderación debe ser mayor a 0.")
        return self

    def normalized(self) -> dict[str, float]:
        total = self.price + self.delivery + self.warranty + self.risk
        return {
            "price": self.price / total,
            "delivery": self.delivery / total,
            "warranty": self.warranty / total,
            "risk": self.risk / total,
        }


class ScoreBreakdown(BaseModel):
    price_score: float = Field(..., ge=0, le=100)
    delivery_score: float = Field(..., ge=0, le=100)
    warranty_score: float = Field(..., ge=0, le=100)
    risk_score: float = Field(..., ge=0, le=100)
    weighted_price: float = Field(..., ge=0, le=100)
    weighted_delivery: float = Field(..., ge=0, le=100)
    weighted_warranty: float = Field(..., ge=0, le=100)
    weighted_risk: float = Field(..., ge=0, le=100)
    total_score: float = Field(..., ge=0, le=100)


class QuoteRecord(ExtractedQuote):
    id: str
    file_name: str
    page_count: int = Field(default=1, ge=1)
    scores: ScoreBreakdown
    rank: int = Field(..., ge=1)
    is_recommended: bool = False


class SummaryMetrics(BaseModel):
    lowest_total: float
    highest_total: float
    average_total: float
    potential_savings: float
    fastest_delivery_days: int
    longest_warranty_months: int
    total_risk_findings: int
    high_severity_findings: int


class DocumentContext(BaseModel):
    file_name: str
    provider_name: str = ""
    pages: list[PageText] = Field(default_factory=list)


class CompareResponse(BaseModel):
    audit_id: str
    project_title: str = "Cuadro Comparativo de Cotizaciones"
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    base_currency: Literal["USD", "PEN", "EUR"] = "USD"
    weights: ScoringWeights
    quotes: list[QuoteRecord]
    recommended_quote_id: str
    risk_findings: list[RiskFinding]
    summary_metrics: SummaryMetrics
    documents: list[DocumentContext] = Field(default_factory=list)


class RecalculateRequest(BaseModel):
    audit_id: str
    weights: ScoringWeights


class ExportExcelRequest(BaseModel):
    audit_id: str | None = None
    project_title: str = "Cuadro Comparativo de Cotizaciones — DocAudit AI"
    base_currency: Literal["USD", "PEN", "EUR"] = "USD"
    weights: ScoringWeights = Field(default_factory=ScoringWeights)
    quotes: list[QuoteRecord] | None = None
    risk_findings: list[RiskFinding] | None = None


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatCitation(BaseModel):
    document_name: str = Field(..., description="Exact PDF filename, e.g. Cotizacion_B.pdf")
    page: int = Field(..., ge=1, description="Exact 1-indexed page number")
    excerpt: str = Field(default="", description="Short literal or contextual excerpt from that page")


class ChatStructuredOutput(BaseModel):
    answer: str = Field(
        ...,
        description="Direct, factual answer in Spanish referencing exact citations like [Archivo.pdf, pág. 3]",
    )
    citations: list[ChatCitation] = Field(
        default_factory=list,
        description="Exact list of document and page citations supporting the answer",
    )


class ChatRequest(BaseModel):
    audit_id: str | None = None
    question: str = Field(..., min_length=2, max_length=2000)
    history: list[ChatMessage] = Field(default_factory=list)
    documents: list[DocumentContext] | None = None


class ChatResponse(BaseModel):
    answer: str
    citations: list[ChatCitation]
    model_used: str
