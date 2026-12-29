"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Scale,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { BackendHealth } from "@/lib/api";

interface UploadHeroProps {
  backendHealth: BackendHealth;
  isAnalyzing: boolean;
  errorMessage: string | null;
  onAnalyzeFiles: (files: File[], projectTitle: string) => void;
  onLoadDemo: () => void;
}

export function UploadHero({
  backendHealth,
  isAnalyzing,
  errorMessage,
  onAnalyzeFiles,
  onLoadDemo,
}: UploadHeroProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [projectTitle, setProjectTitle] = useState(
    "Evaluación Comparativa de Proveedores"
  );
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const addFiles = (incoming: FileList | File[]) => {
    setLocalError(null);
    const list = Array.from(incoming);
    const validPdfs = list.filter((f) =>
      f.name.toLowerCase().endsWith(".pdf")
    );

    if (validPdfs.length !== list.length) {
      setLocalError("Solo se admiten documentos en formato PDF (.pdf).");
    }

    setSelectedFiles((prev) => {
      const existingNames = new Set(prev.map((f) => f.name));
      const merged = [...prev];
      for (const file of validPdfs) {
        if (!existingNames.has(file.name) && merged.length < 4) {
          merged.push(file);
        }
      }
      if (prev.length + validPdfs.length > 4) {
        setLocalError("Puedes comparar un máximo de 4 cotizaciones en PDF a la vez.");
      }
      return merged;
    });
  };

  const removeFile = (name: string) => {
    setSelectedFiles((prev) => prev.filter((f) => f.name !== name));
    setLocalError(null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleSubmit = () => {
    if (selectedFiles.length < 2 || selectedFiles.length > 4) {
      setLocalError("Sube entre 2 y 4 cotizaciones PDF para iniciar la auditoría.");
      return;
    }
    setLocalError(null);
    onAnalyzeFiles(selectedFiles, projectTitle);
  };

  const activeError = localError || errorMessage;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Editorial Header */}
      <div className="mx-auto max-w-3xl text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          <Scale className="h-3.5 w-3.5" />
          <span>Compras, Logística y Legal · Auditoría Documental B2B</span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">
          Compara cotizaciones y TDRs en PDF con rigor financiero y legal
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#475569]">
          Extrae precios con IGV (18%), plazos, garantías, penalidades y
          exclusiones ocultas en segundos. Calibra pesos en tiempo real y
          descarga un cuadro comparativo gerencial en Excel con fórmulas vivas.
        </p>

        {/* Primary 1-Click Demo Banner */}
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#047857] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] sm:w-auto"
          >
            <Sparkles className="h-4 w-4" />
            <span>Cargar caso demo (3 cotizaciones de servidores y redes)</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2.5 text-xs text-[#475569]">
          Funciona al instante en navegador sin necesidad de backend Python ni API Key.
        </p>
      </div>

      {/* Main Upload Card */}
      <div className="mt-10 grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Subir cotizaciones o TDRs propios (2 a 4 PDFs)
              </h2>
              <p className="text-xs text-[#475569]">
                Extracción página por página + salida JSON estricta con Gemini API + DuckDB
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                backendHealth.online && backendHealth.gemini_configured
                  ? "bg-emerald-50 text-emerald-700"
                  : backendHealth.online
                    ? "bg-amber-50 text-amber-700"
                    : "bg-slate-100 text-[#475569]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  backendHealth.online && backendHealth.gemini_configured
                    ? "bg-[#059669]"
                    : backendHealth.online
                      ? "bg-[#D97706]"
                      : "bg-slate-400"
                }`}
              />
              {backendHealth.online && backendHealth.gemini_configured
                ? "FastAPI + Gemini listos"
                : backendHealth.online
                  ? "FastAPI activo (falta GEMINI_API_KEY)"
                  : "Backend local no detectado"}
            </span>
          </div>

          {/* Optional Project Title */}
          <div className="mt-4">
            <label
              htmlFor="project-title"
              className="block text-xs font-medium text-[#334155]"
            >
              Nombre del proceso / licitación
            </label>
            <input
              id="project-title"
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="Ej. Licitación Equipos de Red Planta Norte 2026"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] transition focus:border-[#059669] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
            }}
            className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-9 text-center transition ${
              isDragging
                ? "border-[#059669] bg-emerald-50/60"
                : "border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#059669]/60 hover:bg-emerald-50/20"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#059669] shadow-2xs">
              <UploadCloud className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[#0F172A]">
              Arrastra de 2 a 4 PDFs aquí o haz clic para seleccionar
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              Cotizaciones de proveedores, propuestas técnico-económicas o TDRs · Máx. 20 MB c/u
            </p>
          </div>

          {/* File List */}
          {selectedFiles.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
                <span>Documentos seleccionados ({selectedFiles.length}/4)</span>
                <button
                  type="button"
                  onClick={() => setSelectedFiles([])}
                  className="text-xs text-[#475569] hover:text-[#DC2626]"
                >
                  Limpiar lista
                </button>
              </div>
              {selectedFiles.map((file) => (
                <div
                  key={file.name}
                  className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-[#059669]" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#0F172A]">
                        {file.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#475569] tabular-nums">
                        {(file.size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(file.name)}
                    aria-label={`Quitar ${file.name}`}
                    className="rounded-md p-1 text-[#475569] transition hover:bg-red-50 hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-[#DC2626]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">No se pudo iniciar la comparación</p>
                <p className="mt-0.5 text-red-700">{activeError}</p>
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#475569]">
              {selectedFiles.length < 2
                ? `Faltan al menos ${2 - selectedFiles.length} PDF(s) para habilitar el análisis.`
                : "Listo para normalizar condiciones comerciales y calcular ranking en DuckDB."}
            </p>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={selectedFiles.length < 2 || isAnalyzing}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#334155] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0F172A] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isAnalyzing ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  <span>Extrayendo y auditando con IA...</span>
                </>
              ) : (
                <>
                  <span>Auditar y Comparar PDFs</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Side Value Proposition Panel */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Qué entrega cada auditoría
            </h3>
            <ul className="mt-4 space-y-4">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Normalización Económica (IGV 18%)
                  </p>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    Homologa subtotales, IGV, total final y partidas unitarias aunque cada PDF tenga distinto formato.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Radar de Riesgos y Cláusulas Faltantes
                  </p>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    Detecta exclusiones de alcance, adelantos abusivos, falta de penalidades y garantía insuficiente.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Excel Gerencial con Fórmulas Vivas
                  </p>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    Exporta hojas con fórmulas <code className="font-mono text-[11px]">SUM/MIN/AVERAGE</code>, puntajes dinámicos y formato condicional.
                  </p>
                </div>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-4">
            <p className="text-xs font-semibold text-emerald-900">
              ¿Desplegando en Vercel o probando rápido?
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800/90">
              Usa el caso demo precargado para probar sliders de ponderación, matriz interactiva, chat con citas exactas de página y exportación Excel local.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
