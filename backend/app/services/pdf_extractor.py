from __future__ import annotations

import io
import logging
from typing import Sequence

from app.schemas import PageText

logger = logging.getLogger(__name__)


class PDFExtractionError(Exception):
    """Raised when a PDF cannot be parsed or contains no extractable text."""


def extract_pdf_pages(file_bytes: bytes, file_name: str) -> list[PageText]:
    """
    Extract text from a PDF preserving exact 1-indexed page numbers.
    Uses PyMuPDF (fitz) as primary engine and falls back to pypdf if unavailable.
    """
    if not file_bytes:
        raise PDFExtractionError(f"El archivo '{file_name}' está vacío.")

    pages: list[PageText] = []

    try:
        import fitz  # type: ignore[import-untyped]

        with fitz.open(stream=file_bytes, filetype="pdf") as doc:
            if doc.is_encrypted:
                raise PDFExtractionError(
                    f"El PDF '{file_name}' está protegido con contraseña y no puede ser leído."
                )
            for idx, page in enumerate(doc, start=1):
                raw_text = page.get_text("text") or ""
                cleaned = "\n".join(
                    line.rstrip() for line in raw_text.splitlines()
                ).strip()
                pages.append(PageText(page_number=idx, text=cleaned))
    except PDFExtractionError:
        raise
    except Exception as fitz_err:
        logger.warning(
            "PyMuPDF failed for %s (%s); falling back to pypdf.",
            file_name,
            fitz_err,
        )
        try:
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(file_bytes))
            if reader.is_encrypted:
                raise PDFExtractionError(
                    f"El PDF '{file_name}' está encriptado y no puede ser procesado."
                )
            for idx, page in enumerate(reader.pages, start=1):
                raw_text = page.extract_text() or ""
                cleaned = "\n".join(
                    line.rstrip() for line in raw_text.splitlines()
                ).strip()
                pages.append(PageText(page_number=idx, text=cleaned))
        except PDFExtractionError:
            raise
        except Exception as pypdf_err:
            raise PDFExtractionError(
                f"No se pudo leer el archivo PDF '{file_name}': {pypdf_err}"
            ) from pypdf_err

    if not pages:
        raise PDFExtractionError(
            f"El archivo '{file_name}' no contiene páginas válidas."
        )

    total_chars = sum(len(p.text) for p in pages)
    if total_chars < 20:
        raise PDFExtractionError(
            f"El archivo '{file_name}' no contiene texto extraíble (posible PDF escaneado sin OCR)."
        )

    return pages


def format_pages_for_prompt(file_name: str, pages: Sequence[PageText]) -> str:
    """Render page-tagged document text so Gemini can cite exact page numbers."""
    chunks: list[str] = [f"=== DOCUMENTO: {file_name} (Total páginas: {len(pages)}) ==="]
    for page in pages:
        content = page.text if page.text else "[Página sin texto visible]"
        chunks.append(f"--- [{file_name}, pág. {page.page_number}] ---\n{content}")
    return "\n\n".join(chunks)
