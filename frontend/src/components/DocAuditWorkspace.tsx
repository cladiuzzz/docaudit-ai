"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Info } from "lucide-react";
import type { CompareResponse, ScoringWeights } from "@/types/audit";
import { createDemoAudit } from "@/lib/demo-data";
import { DEFAULT_WEIGHTS, recalculateAuditScores } from "@/lib/scoring";
import {
  type BackendHealth,
  checkBackendHealth,
  exportAuditToExcel,
  uploadAndCompareQuotes,
} from "@/lib/api";
import { Header } from "@/components/Header";
import { UploadHero } from "@/components/UploadHero";
import { ExecutiveSummaryCards } from "@/components/ExecutiveSummaryCards";
import { WeightSliders } from "@/components/WeightSliders";
import { ComparisonMatrix } from "@/components/ComparisonMatrix";
import { ScoreComparisonChart } from "@/components/ScoreComparisonChart";
import { DocumentChatDrawer } from "@/components/DocumentChatDrawer";

export function DocAuditWorkspace() {
  const [audit, setAudit] = useState<CompareResponse | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [backendHealth, setBackendHealth] = useState<BackendHealth>({
    online: false,
    gemini_configured: false,
  });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void checkBackendHealth().then((status) => {
      if (active) setBackendHealth(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const handleLoadDemo = () => {
    setErrorMessage(null);
    const demo = createDemoAudit();
    setAudit(demo);
    setIsDemoMode(true);
    setIsChatOpen(true);
    showToast(
      "Caso demo cargado: 3 cotizaciones de servidores y redes listas para auditar."
    );
  };

  const handleAnalyzeFiles = async (files: File[], projectTitle: string) => {
    setIsAnalyzing(true);
    setErrorMessage(null);
    try {
      const result = await uploadAndCompareQuotes(
        files,
        DEFAULT_WEIGHTS,
        projectTitle
      );
      setAudit(result);
      setIsDemoMode(false);
      setIsChatOpen(true);
      showToast(
        `Auditoría completada para ${result.quotes.length} documentos en DuckDB.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el backend FastAPI. Puedes usar el Modo Demo en 1 clic."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleWeightChange = (nextWeights: ScoringWeights) => {
    setAudit((prev) => (prev ? recalculateAuditScores(prev, nextWeights) : prev));
  };

  const handleExportExcel = async () => {
    if (!audit) return;
    setIsExporting(true);
    try {
      const source = await exportAuditToExcel(audit, isDemoMode);
      showToast(
        source === "backend"
          ? "Excel gerencial (.xlsx) generado con OpenPyXL (fórmulas vivas y formato condicional)."
          : "Excel (.xlsx) exportado en navegador con SheetJS y fórmulas vivas activas."
      );
    } catch {
      showToast("No se pudo generar el archivo Excel.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleReset = () => {
    setAudit(null);
    setIsDemoMode(false);
    setErrorMessage(null);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        hasAudit={Boolean(audit)}
        isDemoMode={isDemoMode}
        backendHealth={backendHealth}
        isExporting={isExporting}
        isChatOpen={isChatOpen}
        onExportExcel={() => void handleExportExcel()}
        onToggleChat={() => setIsChatOpen((v) => !v)}
        onResetAudit={handleReset}
        onLoadDemo={handleLoadDemo}
      />

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-medium text-[#0F172A] shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
          <span>{toast}</span>
        </div>
      )}

      <main className="flex-1">
        {!audit ? (
          <UploadHero
            backendHealth={backendHealth}
            isAnalyzing={isAnalyzing}
            errorMessage={errorMessage}
            onAnalyzeFiles={(files, title) =>
              void handleAnalyzeFiles(files, title)
            }
            onLoadDemo={handleLoadDemo}
          />
        ) : (
          <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
            {/* Project Context Bar */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
                    {audit.project_title}
                  </h1>
                  {isDemoMode && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#D97706]">
                      <Info className="h-3 w-3" />
                      Escenario Demo Interactivo
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#475569]">
                  ID Auditoría:{" "}
                  <span className="font-mono text-[#334155]">
                    {audit.audit_id}
                  </span>{" "}
                  · {audit.quotes.length} proveedores evaluados · Moneda base{" "}
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {audit.base_currency}
                  </span>
                </p>
              </div>
            </div>

            {/* Two-Column Workspace: Analytical Core + Docked Citation Chat */}
            <div
              className={`grid gap-6 ${
                isChatOpen ? "lg:grid-cols-12" : "grid-cols-1"
              }`}
            >
              <div
                className={`min-w-0 space-y-6 ${
                  isChatOpen ? "lg:col-span-8 xl:col-span-9" : ""
                }`}
              >
                <ExecutiveSummaryCards audit={audit} />
                <WeightSliders
                  weights={audit.weights}
                  onChange={handleWeightChange}
                />
                <ComparisonMatrix audit={audit} />
                <ScoreComparisonChart audit={audit} />
              </div>

              {isChatOpen && (
                <div className="lg:col-span-4 xl:col-span-3">
                  <DocumentChatDrawer
                    key={audit.audit_id}
                    audit={audit}
                    isDemoMode={isDemoMode}
                    isOpen={isChatOpen}
                    onClose={() => setIsChatOpen(false)}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mt-12 border-t border-[#E2E8F0] bg-white py-4">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-2 px-4 text-xs text-[#475569] sm:flex-row sm:px-6 lg:px-8">
          <p>
            <span className="font-semibold text-[#0F172A]">DocAudit AI</span> ·
            Auditoría B2B de cotizaciones y TDRs en PDF
          </p>
          <p className="font-mono text-[11px]">
            FastAPI · DuckDB · Gemini Structured Outputs · OpenPyXL / SheetJS
          </p>
        </div>
      </footer>
    </div>
  );
}
