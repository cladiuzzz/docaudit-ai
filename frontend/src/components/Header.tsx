"use client";

import {
  FileSpreadsheet,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { BackendHealth } from "@/lib/api";

interface HeaderProps {
  hasAudit: boolean;
  isDemoMode: boolean;
  backendHealth: BackendHealth;
  isExporting: boolean;
  isChatOpen: boolean;
  onExportExcel: () => void;
  onToggleChat: () => void;
  onResetAudit: () => void;
  onLoadDemo: () => void;
}

export function Header({
  hasAudit,
  isDemoMode,
  backendHealth,
  isExporting,
  isChatOpen,
  onExportExcel,
  onToggleChat,
  onResetAudit,
  onLoadDemo,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#059669] text-white shadow-xs">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold tracking-tight text-[#0F172A]">
                DocAudit AI
              </span>
              <span className="hidden rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569] sm:inline-block">
                B2B Procurement Suite
              </span>
            </div>
            <p className="hidden text-xs text-[#475569] md:block">
              Auditoría y cuadro comparativo normalizado de cotizaciones y TDRs
            </p>
          </div>
        </div>

        {/* Status + Actions */}
        <div className="flex items-center gap-2.5">
          {/* Environment Status Pill */}
          <div
            className="hidden items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#475569] lg:flex"
            title={
              backendHealth.online
                ? "FastAPI conectado y listo para procesar PDFs reales"
                : "Backend FastAPI desconectado — Modo Demo local disponible al 100%"
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isDemoMode
                  ? "bg-amber-500"
                  : backendHealth.online
                    ? "bg-[#059669]"
                    : "bg-slate-400"
              }`}
            />
            {isDemoMode
              ? "Modo Demo (3 cotizaciones)"
              : backendHealth.online
                ? "API FastAPI conectada"
                : "Modo Offline / Demo"}
          </div>

          {!hasAudit ? (
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#047857] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Probar Caso Demo</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onResetAudit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#334155] transition hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Nueva Comparación</span>
              </button>

              <button
                type="button"
                onClick={onToggleChat}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  isChatOpen
                    ? "border-[#334155] bg-[#334155] text-white"
                    : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                }`}
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Chat Documental</span>
              </button>

              <button
                type="button"
                onClick={onExportExcel}
                disabled={isExporting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>
                  {isExporting ? "Generando..." : "Exportar Excel (.xlsx)"}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
