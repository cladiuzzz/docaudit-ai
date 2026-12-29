from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import Response

from app.config import Settings, get_settings
from app.schemas import (
    ChatRequest,
    ChatResponse,
    CompareResponse,
    ExportExcelRequest,
    RecalculateRequest,
    ScoringWeights,
)
from app.services.analytics_db import DuckDBAnalyticsStore
from app.services.excel_exporter import build_executive_excel
from app.services.gemini_service import GeminiAuditService, GeminiServiceError
from app.services.pdf_extractor import PDFExtractionError, extract_pdf_pages

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/audit", tags=["Audit"])


def get_store(request: Request) -> DuckDBAnalyticsStore:
    return request.app.state.analytics_store


def get_gemini_service(settings: Annotated[Settings, Depends(get_settings)]) -> GeminiAuditService:
    return GeminiAuditService(settings)


@router.post("/compare", response_model=CompareResponse)
async def compare_quotes(
    files: Annotated[list[UploadFile], File(description="De 2 a 4 archivos PDF de cotizaciones o TDRs")],
    weights_json: Annotated[str | None, Form()] = None,
    project_title: Annotated[str, Form()] = "Cuadro Comparativo de Cotizaciones",
    settings: Settings = Depends(get_settings),
    store: DuckDBAnalyticsStore = Depends(get_store),
    gemini: GeminiAuditService = Depends(get_gemini_service),
) -> CompareResponse:
    """
    Receive 2 to 4 PDF quotes/TDRs, extract page-tagged text, normalize via Gemini Structured Outputs,
    store in DuckDB, and compute the weighted vendor ranking.
    """
    if len(files) < 2 or len(files) > 4:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debes subir entre 2 y 4 archivos PDF para realizar la comparación.",
        )

    try:
        weights = (
            ScoringWeights.model_validate(json.loads(weights_json))
            if weights_json
            else ScoringWeights()
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Formato inválido en weights_json: {exc}",
        ) from exc

    max_bytes = settings.max_file_size_mb * 1024 * 1024
    extracted_payload = []

    for upload in files:
        file_name = upload.filename or "documento.pdf"
        if not file_name.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"El archivo '{file_name}' no es un PDF válido.",
            )

        raw_bytes = await upload.read()
        if len(raw_bytes) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"El archivo '{file_name}' excede el límite de {settings.max_file_size_mb} MB.",
            )

        try:
            pages = extract_pdf_pages(raw_bytes, file_name)
        except PDFExtractionError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(exc),
            ) from exc

        try:
            extracted_quote = gemini.extract_quote(file_name=file_name, pages=pages)
        except GeminiServiceError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

        extracted_payload.append((file_name, pages, extracted_quote))

    return store.save_and_rank_audit(
        extracted_items=extracted_payload,
        weights=weights,
        project_title=project_title.strip() or "Cuadro Comparativo de Cotizaciones",
    )


@router.post("/recalculate", response_model=CompareResponse)
async def recalculate_ranking(
    payload: RecalculateRequest,
    store: DuckDBAnalyticsStore = Depends(get_store),
) -> CompareResponse:
    """Recompute DuckDB weighted vendor scores using updated user slider weights."""
    try:
        return store.evaluate_audit(audit_id=payload.audit_id, weights=payload.weights)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.post("/export-excel")
async def export_excel(
    payload: ExportExcelRequest,
    store: DuckDBAnalyticsStore = Depends(get_store),
) -> Response:
    """
    Generate an executive .xlsx workbook using OpenPyXL with live formulas
    (SUM, MIN, MAX, AVERAGE, weighted score) and conditional formatting.
    """
    quotes = payload.quotes
    risk_findings = payload.risk_findings
    project_title = payload.project_title
    base_currency = payload.base_currency
    weights = payload.weights

    if not quotes and payload.audit_id:
        try:
            audit_data = store.evaluate_audit(audit_id=payload.audit_id, weights=payload.weights)
            quotes = audit_data.quotes
            risk_findings = audit_data.risk_findings
            project_title = audit_data.project_title
            base_currency = audit_data.base_currency
            weights = audit_data.weights
        except KeyError as exc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=str(exc),
            ) from exc

    if not quotes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Debes proporcionar un audit_id válido o la lista de cotizaciones a exportar.",
        )

    workbook_bytes = build_executive_excel(
        project_title=project_title,
        base_currency=base_currency,
        weights=weights,
        quotes=quotes,
        risk_findings=risk_findings or [],
    )

    stamp = datetime.now().strftime("%Y%m%d_%H%M")
    filename = f"DocAudit_Comparativo_{stamp}.xlsx"

    return Response(
        content=workbook_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post("/chat", response_model=ChatResponse)
async def chat_with_documents(
    payload: ChatRequest,
    store: DuckDBAnalyticsStore = Depends(get_store),
    gemini: GeminiAuditService = Depends(get_gemini_service),
) -> ChatResponse:
    """
    Answer procurement/legal questions grounded in uploaded PDFs,
    returning exact document + page citations (e.g. [Cotización_B.pdf, pág. 3]).
    """
    documents = payload.documents
    if not documents and payload.audit_id:
        documents = store.get_audit_documents(payload.audit_id)

    if not documents:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se encontraron documentos para este audit_id. Vuelve a cargar los PDFs.",
        )

    try:
        return gemini.answer_question(
            question=payload.question,
            documents=documents,
            history=payload.history,
        )
    except GeminiServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
