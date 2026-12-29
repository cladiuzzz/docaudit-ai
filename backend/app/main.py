from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers.audit import router as audit_router
from app.services.analytics_db import DuckDBAnalyticsStore

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("docaudit.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    app.state.analytics_store = DuckDBAnalyticsStore(db_path=settings.duckdb_path)
    logger.info(
        "DocAudit AI initialized (model=%s, duckdb=%s)",
        settings.gemini_model,
        settings.duckdb_path,
    )
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "API B2B para comparar cotizaciones de proveedores y TDRs en PDF con "
            "Gemini Structured Outputs, DuckDB y exportación ejecutiva a Excel."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["Content-Disposition"],
    )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error": "validation_error",
                "message": "Los datos enviados no cumplen el formato requerido.",
                "details": exc.errors(),
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled server error: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": "internal_server_error",
                "message": "Ocurrió un error interno inesperado en el servidor.",
            },
        )

    @app.get("/health", tags=["Health"])
    @app.get("/api/health", tags=["Health"])
    async def health_check() -> dict[str, object]:
        cfg = get_settings()
        return {
            "status": "ok",
            "service": cfg.app_name,
            "version": cfg.app_version,
            "gemini_configured": bool(
                cfg.gemini_api_key and not cfg.gemini_api_key.startswith("your_")
            ),
            "gemini_model": cfg.gemini_model,
            "duckdb_path": cfg.duckdb_path,
        }

    app.include_router(audit_router)
    return app


app = create_app()
