from __future__ import annotations

import logging
from typing import Sequence

from google import genai

from app.config import Settings
from app.schemas import (
    ChatMessage,
    ChatResponse,
    ChatStructuredOutput,
    DocumentContext,
    ExtractedQuote,
    PageText,
)
from app.services.pdf_extractor import format_pages_for_prompt

logger = logging.getLogger(__name__)


class GeminiServiceError(Exception):
    """Raised when Gemini API configuration or execution fails."""


EXTRACTION_SYSTEM_INSTRUCTION = """
Eres un auditor senior de compras B2B, logística y contratos (especialista en cotizaciones corporativas y Términos de Referencia / TDRs en Latinoamérica y Perú).
Tu tarea es leer el texto extraído con marcadores de página de una cotización o propuesta técnica-económica en PDF y devolver EXCLUSIVAMENTE un objeto JSON estructurado que cumpla estrictamente el esquema solicitado.

Reglas críticas de normalización:
1. Moneda: normaliza a "USD", "PEN" o "EUR".
2. Impuestos (IGV 18%):
   - Si el documento muestra subtotal sin IGV, calcula igv_amount = round(subtotal * 0.18, 2) y total_with_igv = round(subtotal + igv_amount, 2).
   - Si el documento muestra solo el total incluido IGV, calcula subtotal = round(total_with_igv / 1.18, 2) e igv_amount = round(total_with_igv - subtotal, 2).
   - Verifica coherencia aritmética: total_with_igv debe ser igual a subtotal + igv_amount.
3. Plazo de entrega: convierte semanas o meses a días calendario (ej. 3 semanas = 21 días, 1 mes = 30 días).
4. Garantía: convierte años a meses (ej. 3 años = 36 meses).
5. Exclusiones, penalidades y cláusulas faltantes:
   - Identifica explícitamente qué queda excluido (instalación, licencias, cableado, flete, aduanas, soporte 24x7, etc.).
   - Identifica cláusulas críticas faltantes (penalidades por retraso, SLA definido, confidencialidad, validez clara, etc.).
   - Asigna un `risk_index` realista de 0 (riesgo mínimo) a 100 (riesgo crítico) basado en exclusiones ocultas, ausencia de penalidades, garantía baja o plazos ambiguos.
   - En cada elemento de `risk_findings`, incluye siempre `document_name`, `provider_name`, `page_ref` exacto y `severity` ("high", "medium", "low").
6. Partidas (`line_items`): extrae todos los ítems/partidas principales con cantidad, unidad, precio unitario, subtotal y número de página (`page_ref`).
7. Responde siempre en español corporativo claro y preciso.
""".strip()

CHAT_SYSTEM_INSTRUCTION = """
Eres el asistente de auditoría documental de DocAudit AI para gerencias de compras, logística y legal.
Responde preguntas comparativas y específicas basándote ÚNICAMENTE en los documentos PDF provistos.

Reglas obligatorias:
1. Toda afirmación fáctica sobre precios, plazos, garantías, exclusiones, penalidades o cláusulas DEBE incluir citas exactas dentro del texto en formato: [Nombre_Archivo.pdf, pág. N].
2. Además, llena el arreglo `citations` con cada documento, número de página exacto y un breve extracto literal o contextual de respaldo.
3. Si un documento omite una cláusula (por ejemplo, no incluye penalidades), indícalo explícitamente señalando en qué página revisaste las condiciones comerciales.
4. No inventes datos que no estén en los documentos.
5. Mantén un tono ejecutivo, directo y estructurado en español.
""".strip()


class GeminiAuditService:
    """Wrapper over the official google-genai SDK using the Interactions API."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._model = settings.gemini_model or "gemini-helium"

    def _get_client(self) -> genai.Client:
        if not self._settings.gemini_api_key or self._settings.gemini_api_key.startswith("your_"):
            raise GeminiServiceError(
                "GEMINI_API_KEY no está configurada en el backend. "
                "Agrega una clave válida en backend/.env o usa el Modo Demo en el frontend."
            )
        return genai.Client(api_key=self._settings.gemini_api_key)

    def extract_quote(self, file_name: str, pages: Sequence[PageText]) -> ExtractedQuote:
        """Extract normalized B2B procurement data from a single PDF using Strict Structured Outputs."""
        client = self._get_client()
        document_text = format_pages_for_prompt(file_name, pages)

        prompt = (
            f"Analiza y normaliza la siguiente cotización/TDR proveniente del archivo `{file_name}`.\n"
            "Asegúrate de completar todos los campos económicos, logísticos, contractuales, "
            "partidas unitarias y hallazgos de riesgo con su número de página exacto.\n\n"
            f"{document_text}"
        )

        try:
            interaction = client.interactions.create(
                model=self._model,
                input=prompt,
                system_instruction=EXTRACTION_SYSTEM_INSTRUCTION,
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": ExtractedQuote.model_json_schema(),
                },
            )
        except Exception as exc:
            logger.exception("Gemini extraction failed for %s", file_name)
            raise GeminiServiceError(
                f"Error al invocar Gemini API para '{file_name}': {exc}"
            ) from exc

        raw_json = interaction.output_text
        if not raw_json:
            raise GeminiServiceError(
                f"Gemini API devolvió una respuesta vacía para '{file_name}'."
            )

        try:
            parsed = ExtractedQuote.model_validate_json(raw_json)
        except Exception as exc:
            logger.exception("Structured output validation failed for %s", file_name)
            raise GeminiServiceError(
                f"La respuesta estructurada de Gemini no cumplió el esquema esperado para '{file_name}': {exc}"
            ) from exc

        return self._post_validate_quote(parsed, file_name)

    def answer_question(
        self,
        question: str,
        documents: Sequence[DocumentContext],
        history: Sequence[ChatMessage] | None = None,
    ) -> ChatResponse:
        """Answer a question over the uploaded PDF documents with exact page citations."""
        if not documents:
            raise GeminiServiceError(
                "No hay documentos cargados para responder la consulta."
            )

        client = self._get_client()

        docs_payload = "\n\n".join(
            format_pages_for_prompt(doc.file_name, doc.pages) for doc in documents
        )

        history_block = ""
        if history:
            recent = history[-6:]
            formatted_turns = [
                f"{'Usuario' if msg.role == 'user' else 'Auditor IA'}: {msg.content}"
                for msg in recent
            ]
            history_block = "Historial reciente de la conversación:\n" + "\n".join(formatted_turns) + "\n\n"

        prompt = (
            f"{history_block}"
            "Documentos disponibles para auditoría:\n"
            f"{docs_payload}\n\n"
            f"Pregunta del usuario: {question}\n"
            "Responde con precisión gerencial e incluye citas exactas [Archivo.pdf, pág. N]."
        )

        try:
            interaction = client.interactions.create(
                model=self._model,
                input=prompt,
                system_instruction=CHAT_SYSTEM_INSTRUCTION,
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": ChatStructuredOutput.model_json_schema(),
                },
            )
        except Exception as exc:
            logger.exception("Gemini chat failed")
            raise GeminiServiceError(
                f"Error al consultar Gemini API en el chat documental: {exc}"
            ) from exc

        raw_json = interaction.output_text
        if not raw_json:
            raise GeminiServiceError("Gemini API devolvió una respuesta vacía en el chat.")

        try:
            structured = ChatStructuredOutput.model_validate_json(raw_json)
        except Exception as exc:
            raise GeminiServiceError(
                f"Error al validar las citas estructuradas del chat: {exc}"
            ) from exc

        return ChatResponse(
            answer=structured.answer,
            citations=structured.citations,
            model_used=self._model,
        )

    @staticmethod
    def _post_validate_quote(quote: ExtractedQuote, file_name: str) -> ExtractedQuote:
        """Guarantee IGV 18% arithmetic consistency and fill metadata on findings."""
        igv_rate = quote.igv_rate if quote.igv_rate > 0 else 0.18
        subtotal = round(quote.subtotal, 2)
        igv_amount = round(quote.igv_amount, 2)
        total = round(quote.total_with_igv, 2)

        if subtotal > 0 and total == 0:
            igv_amount = round(subtotal * igv_rate, 2)
            total = round(subtotal + igv_amount, 2)
        elif total > 0 and subtotal == 0:
            subtotal = round(total / (1.0 + igv_rate), 2)
            igv_amount = round(total - subtotal, 2)
        elif subtotal > 0 and abs((subtotal + igv_amount) - total) > 1.0:
            igv_amount = round(subtotal * igv_rate, 2)
            total = round(subtotal + igv_amount, 2)

        enriched_findings = []
        for idx, finding in enumerate(quote.risk_findings, start=1):
            enriched_findings.append(
                finding.model_copy(
                    update={
                        "id": finding.id or f"rf-{file_name}-{idx}",
                        "document_name": finding.document_name or file_name,
                        "provider_name": finding.provider_name or quote.provider_name,
                    }
                )
            )

        return quote.model_copy(
            update={
                "subtotal": subtotal,
                "igv_rate": igv_rate,
                "igv_amount": igv_amount,
                "total_with_igv": total,
                "risk_findings": enriched_findings,
            }
        )
