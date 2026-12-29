from __future__ import annotations

import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

import duckdb

from app.schemas import (
    CompareResponse,
    DocumentContext,
    ExtractedQuote,
    PageText,
    QuoteLineItem,
    QuoteRecord,
    RiskFinding,
    ScoreBreakdown,
    ScoringWeights,
    SummaryMetrics,
)


class DuckDBAnalyticsStore:
    """
    Analytical DuckDB store (in-memory or local file) that persists extracted quotes,
    document pages, and computes weighted B2B vendor rankings via SQL window functions.
    """

    def __init__(self, db_path: str = ":memory:") -> None:
        if db_path != ":memory:":
            Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._conn = duckdb.connect(database=db_path)
        self._lock = threading.RLock()
        self._initialize_schema()

    def _initialize_schema(self) -> None:
        with self._lock:
            self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS audits (
                    audit_id VARCHAR PRIMARY KEY,
                    project_title VARCHAR,
                    base_currency VARCHAR,
                    weights_json VARCHAR,
                    created_at VARCHAR
                );

                CREATE TABLE IF NOT EXISTS quotes (
                    quote_id VARCHAR PRIMARY KEY,
                    audit_id VARCHAR NOT NULL,
                    file_name VARCHAR NOT NULL,
                    page_count INTEGER NOT NULL,
                    provider_name VARCHAR NOT NULL,
                    tax_id VARCHAR,
                    currency VARCHAR NOT NULL,
                    subtotal DOUBLE NOT NULL,
                    igv_rate DOUBLE NOT NULL,
                    igv_amount DOUBLE NOT NULL,
                    total_with_igv DOUBLE NOT NULL,
                    delivery_days INTEGER NOT NULL,
                    payment_terms VARCHAR,
                    warranty_months INTEGER NOT NULL,
                    offer_validity_days INTEGER NOT NULL,
                    penalties_summary VARCHAR,
                    exclusions_json VARCHAR,
                    missing_clauses_json VARCHAR,
                    risk_index DOUBLE NOT NULL,
                    executive_summary VARCHAR,
                    confidence_score DOUBLE NOT NULL,
                    line_items_json VARCHAR,
                    risk_findings_json VARCHAR
                );

                CREATE TABLE IF NOT EXISTS document_pages (
                    audit_id VARCHAR NOT NULL,
                    quote_id VARCHAR NOT NULL,
                    file_name VARCHAR NOT NULL,
                    provider_name VARCHAR NOT NULL,
                    page_number INTEGER NOT NULL,
                    page_text VARCHAR
                );
                """
            )

    def save_and_rank_audit(
        self,
        extracted_items: Sequence[tuple[str, list[PageText], ExtractedQuote]],
        weights: ScoringWeights,
        project_title: str = "Cuadro Comparativo de Cotizaciones",
    ) -> CompareResponse:
        audit_id = f"aud-{uuid.uuid4().hex[:10]}"
        created_at = datetime.now(timezone.utc).isoformat()
        base_currency = extracted_items[0][2].currency if extracted_items else "USD"

        with self._lock:
            self._conn.execute(
                "INSERT INTO audits VALUES (?, ?, ?, ?, ?)",
                [
                    audit_id,
                    project_title,
                    base_currency,
                    weights.model_dump_json(),
                    created_at,
                ],
            )

            for idx, (file_name, pages, quote) in enumerate(extracted_items, start=1):
                quote_id = f"q-{audit_id}-{idx}"
                self._conn.execute(
                    """
                    INSERT INTO quotes VALUES (
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    )
                    """,
                    [
                        quote_id,
                        audit_id,
                        file_name,
                        len(pages),
                        quote.provider_name,
                        quote.tax_id,
                        quote.currency,
                        quote.subtotal,
                        quote.igv_rate,
                        quote.igv_amount,
                        quote.total_with_igv,
                        quote.delivery_days,
                        quote.payment_terms,
                        quote.warranty_months,
                        quote.offer_validity_days,
                        quote.penalties_summary,
                        json.dumps(quote.exclusions, ensure_ascii=False),
                        json.dumps(quote.missing_clauses, ensure_ascii=False),
                        quote.risk_index,
                        quote.executive_summary,
                        quote.confidence_score,
                        json.dumps(
                            [item.model_dump() for item in quote.line_items],
                            ensure_ascii=False,
                        ),
                        json.dumps(
                            [rf.model_dump() for rf in quote.risk_findings],
                            ensure_ascii=False,
                        ),
                    ],
                )

                for page in pages:
                    self._conn.execute(
                        "INSERT INTO document_pages VALUES (?, ?, ?, ?, ?, ?)",
                        [
                            audit_id,
                            quote_id,
                            file_name,
                            quote.provider_name,
                            page.page_number,
                            page.text,
                        ],
                    )

        return self.evaluate_audit(audit_id=audit_id, weights=weights)

    def evaluate_audit(
        self,
        audit_id: str,
        weights: ScoringWeights | None = None,
    ) -> CompareResponse:
        """Compute weighted vendor scores using DuckDB SQL analytical window functions."""
        with self._lock:
            audit_row = self._conn.execute(
                "SELECT project_title, base_currency, weights_json, created_at FROM audits WHERE audit_id = ?",
                [audit_id],
            ).fetchone()

            if not audit_row:
                raise KeyError(f"Auditoría '{audit_id}' no encontrada en DuckDB.")

            project_title, base_currency, stored_weights_json, created_at = audit_row
            active_weights = (
                weights
                if weights is not None
                else ScoringWeights.model_validate_json(stored_weights_json)
            )
            norm = active_weights.normalized()

            if weights is not None:
                self._conn.execute(
                    "UPDATE audits SET weights_json = ? WHERE audit_id = ?",
                    [active_weights.model_dump_json(), audit_id],
                )

            rows = self._conn.execute(
                """
                WITH base AS (
                    SELECT
                        quote_id,
                        file_name,
                        page_count,
                        provider_name,
                        tax_id,
                        currency,
                        subtotal,
                        igv_rate,
                        igv_amount,
                        total_with_igv,
                        delivery_days,
                        payment_terms,
                        warranty_months,
                        offer_validity_days,
                        penalties_summary,
                        exclusions_json,
                        missing_clauses_json,
                        risk_index,
                        executive_summary,
                        confidence_score,
                        line_items_json,
                        risk_findings_json,
                        MIN(CASE WHEN total_with_igv > 0 THEN total_with_igv END) OVER () AS min_total,
                        MIN(CASE WHEN delivery_days > 0 THEN delivery_days END) OVER () AS min_delivery,
                        MAX(warranty_months) OVER () AS max_warranty
                    FROM quotes
                    WHERE audit_id = ?
                ),
                scored AS (
                    SELECT
                        *,
                        ROUND(
                            CASE
                                WHEN total_with_igv > 0 AND min_total > 0
                                    THEN LEAST(100.0, (min_total / total_with_igv) * 100.0)
                                ELSE 100.0
                            END,
                            2
                        ) AS price_score,
                        ROUND(
                            CASE
                                WHEN delivery_days > 0 AND min_delivery > 0
                                    THEN LEAST(100.0, (CAST(min_delivery AS DOUBLE) / CAST(delivery_days AS DOUBLE)) * 100.0)
                                ELSE 100.0
                            END,
                            2
                        ) AS delivery_score,
                        ROUND(
                            CASE
                                WHEN max_warranty > 0
                                    THEN LEAST(100.0, (CAST(warranty_months AS DOUBLE) / CAST(max_warranty AS DOUBLE)) * 100.0)
                                ELSE 100.0
                            END,
                            2
                        ) AS warranty_score,
                        ROUND(GREATEST(0.0, LEAST(100.0, 100.0 - risk_index)), 2) AS risk_score
                    FROM base
                ),
                weighted AS (
                    SELECT
                        *,
                        ROUND(price_score * ?, 2) AS weighted_price,
                        ROUND(delivery_score * ?, 2) AS weighted_delivery,
                        ROUND(warranty_score * ?, 2) AS weighted_warranty,
                        ROUND(risk_score * ?, 2) AS weighted_risk,
                        ROUND(
                            (price_score * ?) +
                            (delivery_score * ?) +
                            (warranty_score * ?) +
                            (risk_score * ?),
                            2
                        ) AS total_score
                    FROM scored
                )
                SELECT
                    quote_id,
                    file_name,
                    page_count,
                    provider_name,
                    tax_id,
                    currency,
                    subtotal,
                    igv_rate,
                    igv_amount,
                    total_with_igv,
                    delivery_days,
                    payment_terms,
                    warranty_months,
                    offer_validity_days,
                    penalties_summary,
                    exclusions_json,
                    missing_clauses_json,
                    risk_index,
                    executive_summary,
                    confidence_score,
                    line_items_json,
                    risk_findings_json,
                    price_score,
                    delivery_score,
                    warranty_score,
                    risk_score,
                    weighted_price,
                    weighted_delivery,
                    weighted_warranty,
                    weighted_risk,
                    total_score,
                    ROW_NUMBER() OVER (ORDER BY total_score DESC, total_with_igv ASC) AS vendor_rank
                FROM weighted
                ORDER BY vendor_rank ASC
                """,
                [
                    audit_id,
                    norm["price"],
                    norm["delivery"],
                    norm["warranty"],
                    norm["risk"],
                    norm["price"],
                    norm["delivery"],
                    norm["warranty"],
                    norm["risk"],
                ],
            ).fetchall()

            documents = self.get_audit_documents(audit_id)

        quotes: list[QuoteRecord] = []
        all_findings: list[RiskFinding] = []

        for row in rows:
            (
                quote_id,
                file_name,
                page_count,
                provider_name,
                tax_id,
                currency,
                subtotal,
                igv_rate,
                igv_amount,
                total_with_igv,
                delivery_days,
                payment_terms,
                warranty_months,
                offer_validity_days,
                penalties_summary,
                exclusions_json,
                missing_clauses_json,
                risk_index,
                executive_summary,
                confidence_score,
                line_items_json,
                risk_findings_json,
                price_score,
                delivery_score,
                warranty_score,
                risk_score,
                weighted_price,
                weighted_delivery,
                weighted_warranty,
                weighted_risk,
                total_score,
                vendor_rank,
            ) = row

            parsed_items = [
                QuoteLineItem.model_validate(item)
                for item in json.loads(line_items_json or "[]")
            ]
            parsed_findings = [
                RiskFinding.model_validate(rf)
                for rf in json.loads(risk_findings_json or "[]")
            ]
            all_findings.extend(parsed_findings)

            scores = ScoreBreakdown(
                price_score=float(price_score),
                delivery_score=float(delivery_score),
                warranty_score=float(warranty_score),
                risk_score=float(risk_score),
                weighted_price=float(weighted_price),
                weighted_delivery=float(weighted_delivery),
                weighted_warranty=float(weighted_warranty),
                weighted_risk=float(weighted_risk),
                total_score=float(total_score),
            )

            quotes.append(
                QuoteRecord(
                    id=quote_id,
                    file_name=file_name,
                    page_count=int(page_count),
                    provider_name=provider_name,
                    tax_id=tax_id,
                    currency=currency,
                    subtotal=float(subtotal),
                    igv_rate=float(igv_rate),
                    igv_amount=float(igv_amount),
                    total_with_igv=float(total_with_igv),
                    delivery_days=int(delivery_days),
                    payment_terms=payment_terms,
                    warranty_months=int(warranty_months),
                    offer_validity_days=int(offer_validity_days),
                    penalties_summary=penalties_summary,
                    exclusions=json.loads(exclusions_json or "[]"),
                    missing_clauses=json.loads(missing_clauses_json or "[]"),
                    risk_index=float(risk_index),
                    risk_findings=parsed_findings,
                    line_items=parsed_items,
                    executive_summary=executive_summary,
                    confidence_score=float(confidence_score),
                    scores=scores,
                    rank=int(vendor_rank),
                    is_recommended=(int(vendor_rank) == 1),
                )
            )

        totals = [q.total_with_igv for q in quotes]
        lowest_total = min(totals) if totals else 0.0
        highest_total = max(totals) if totals else 0.0
        average_total = round(sum(totals) / len(totals), 2) if totals else 0.0

        summary_metrics = SummaryMetrics(
            lowest_total=round(lowest_total, 2),
            highest_total=round(highest_total, 2),
            average_total=average_total,
            potential_savings=round(highest_total - lowest_total, 2),
            fastest_delivery_days=min((q.delivery_days for q in quotes), default=0),
            longest_warranty_months=max((q.warranty_months for q in quotes), default=0),
            total_risk_findings=len(all_findings),
            high_severity_findings=sum(1 for f in all_findings if f.severity == "high"),
        )

        recommended_id = quotes[0].id if quotes else ""

        return CompareResponse(
            audit_id=audit_id,
            project_title=project_title,
            created_at=created_at,
            base_currency=base_currency,
            weights=active_weights,
            quotes=quotes,
            recommended_quote_id=recommended_id,
            risk_findings=all_findings,
            summary_metrics=summary_metrics,
            documents=documents,
        )

    def get_audit_documents(self, audit_id: str) -> list[DocumentContext]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT file_name, provider_name, page_number, page_text
                FROM document_pages
                WHERE audit_id = ?
                ORDER BY file_name ASC, page_number ASC
                """,
                [audit_id],
            ).fetchall()

        grouped: dict[str, DocumentContext] = {}
        for file_name, provider_name, page_number, page_text in rows:
            if file_name not in grouped:
                grouped[file_name] = DocumentContext(
                    file_name=file_name,
                    provider_name=provider_name,
                    pages=[],
                )
            grouped[file_name].pages.append(
                PageText(page_number=int(page_number), text=page_text or "")
            )
        return list(grouped.values())
