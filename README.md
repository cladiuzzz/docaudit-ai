# DocAudit AI

**Plataforma B2B de auditoría y cuadro comparativo inteligente de cotizaciones de proveedores y Términos de Referencia (TDRs) en PDF.**

Diseñada con una interfaz **Modo Claro Corporativo** para gerencias de compras, logística y legal, DocAudit AI extrae automáticamente condiciones económicas (subtotal, IGV 18%, total), plazos, garantías, exclusiones y penalidades de 2 a 4 PDFs, pondera a cada proveedor en tiempo real y exporta un libro Excel (`.xlsx`) gerencial con **fórmulas vivas** y formato condicional.

---

## Arquitectura del Monorepo

```mermaid
flowchart LR
    U[Gerencia de Compras / Legal] --> FE[Next.js 15 Frontend\nTailwind + Recharts + SheetJS]
    FE -->|Modo Demo 1-Clic\nSin backend ni API Key| DEMO[Motor Demo Local\nScoring + Chat Citas + SheetJS]
    FE -->|POST /api/audit/compare\nPOST /api/audit/chat\nPOST /api/audit/export-excel| API[FastAPI Backend\nPython 3.11+]
    API --> PDF[PyMuPDF / PyPDF\nExtracción por página]
    PDF --> GEM[Google Gemini API\nStructured Outputs JSON]
    GEM --> DDB[(DuckDB\nScoring analítico SQL)]
    DDB --> XLS[OpenPyXL\nExcel con fórmulas vivas]
```

```text
docaudit-ai/
├── backend/                     # Python 3.11+ · FastAPI · DuckDB · Gemini API · OpenPyXL
│   ├── app/
│   │   ├── main.py              # App FastAPI, CORS, healthchecks y manejo de errores
│   │   ├── config.py            # Configuración tipada con pydantic-settings
│   │   ├── schemas.py           # Modelos Pydantic estrictos (Structured Outputs)
│   │   ├── routers/audit.py     # /compare, /recalculate, /export-excel, /chat
│   │   └── services/
│   │       ├── pdf_extractor.py # Extracción página por página (PyMuPDF + fallback pypdf)
│   │       ├── gemini_service.py# Extracción JSON estricta y chat con citas exactas
│   │       ├── analytics_db.py  # Almacenamiento DuckDB y ranking ponderado vía SQL
│   │       └── excel_exporter.py# Libro .xlsx gerencial con fórmulas SUM/MIN/AVERAGE
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/                    # Next.js 15 App Router · TypeScript · Tailwind · Recharts · SheetJS
│   ├── src/
│   │   ├── app/                 # Layout con Geist + Geist Mono y página principal
│   │   ├── components/          # UploadHero, WeightSliders, ComparisonMatrix, Charts, ChatDrawer
│   │   ├── lib/                 # scoring.ts, demo-data.ts, excel-client.ts, api.ts
│   │   └── types/audit.ts       # Contratos TypeScript alineados al backend
│   ├── Dockerfile
│   └── .env.example
└── docker-compose.yml
```

---

## Funcionalidades Clave

- **Carga de 2 a 4 PDFs + Modo Demo en 1 clic**: Sube cotizaciones reales o activa al instante el escenario realista precargado (*3 cotizaciones de servidores y redes*) sin encender Python ni configurar API keys.
- **Extracción Estructurada y Normalización (IGV 18%)**: Homologa razón social, RUC/ID, moneda, subtotal, IGV (18%), total, plazo de entrega, condiciones de pago, garantía, validez, exclusiones, cláusulas faltantes, penalidades y partidas unitarias.
- **Sliders de Ponderación en Tiempo Real**: Calibra pesos de **Precio**, **Plazo de Entrega**, **Garantía** y **Riesgo Contractual** (o usa presets ejecutivos) para recalcular el puntaje `0–100` y la insignia de **Proveedor Recomendado** al instante.
- **Matriz Comparativa Interactiva y Gráficos Recharts**: Resaltado automático en verde esmeralda del mejor valor por fila, alertas semánticas (ámbar/rojo) para riesgos y gráfico apilado de puntajes y costos.
- **Chat Documental con Citas Exactas**: Preguntas sugeridas y libres que responden con referencias exactas de archivo y página (ej. `[Propuesta_TechAndina_Infra_v3.pdf, pág. 4]`) con vista previa del extracto.
- **Exportación a Excel con Fórmulas Vivas**:
  - **Con Backend (OpenPyXL)**: 3 hojas estilizadas (`Resumen Comparativo`, `Partidas Unitarias`, `Hallazgos y Riesgos`), formato moneda, celdas de peso editables referenciadas por fórmulas vivas (`SUM`, `MIN`, `MAX`, `AVERAGE`) y formato condicional.
  - **Fallback Cliente (SheetJS / Modo Demo)**: Genera el `.xlsx` directamente en el navegador con fórmulas vivas cuando se despliega solo el frontend en Vercel.

---

## Variables de Entorno

### Backend (`backend/.env`)

| Variable | Obligatoria | Valor por defecto | Descripción |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Sí (para PDFs reales) | — | Clave de API de Google Gemini |
| `GEMINI_MODEL` | No | `gemini-helium` | Modelo Gemini para extracción y chat |
| `ALLOWED_ORIGINS` | No | `http://localhost:3000,http://127.0.0.1:3000` | Orígenes CORS separados por coma |
| `DUCKDB_PATH` | No | `:memory:` | Ruta de DuckDB (`:memory:` o archivo `.duckdb`) |
| `MAX_FILE_SIZE_MB` | No | `20` | Tamaño máximo por PDF en MB |

### Frontend (`frontend/.env.local`)

| Variable | Obligatoria | Valor por defecto | Descripción |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | No | `http://localhost:8000` | URL base del backend FastAPI |

---

## Ejecución Local con Docker Compose

1. Crea el archivo de entorno del backend a partir de la plantilla:
   ```bash
   cp backend/.env.example backend/.env
   ```
2. Coloca tu `GEMINI_API_KEY` dentro de `backend/.env`.
3. Levanta ambos servicios desde la raíz del monorepo:
   ```bash
   docker compose up --build
   ```
4. Abre la aplicación:
   - **Frontend**: `http://localhost:3000`
   - **Backend Swagger UI**: `http://localhost:8000/docs`

---

## Desarrollo Local (Sin Docker)

### Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS / Linux:      source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

### Frontend (Next.js 15)

```bash
cd frontend
npm install
npm run dev
```

---

## Despliegue en Vercel (Modo Demo Gratuito)

Puedes desplegar el frontend en el plan gratuito de **Vercel** sin necesidad de hospedar el backend Python:

1. Importa este repositorio en Vercel.
2. Configura **Root Directory** como `frontend`.
3. Deja `NEXT_PUBLIC_API_URL` vacía (o apunta a tu instancia de FastAPI en Cloud Run / Render / Railway cuando desees analizar PDFs propios).
4. Al desplegar, el botón **"Cargar caso demo (3 cotizaciones de servidores y redes)"** habilita la experiencia completa: sliders de ponderación, matriz interactiva, gráficos Recharts, chat documental con citas de página y exportación `.xlsx` en cliente con SheetJS.
