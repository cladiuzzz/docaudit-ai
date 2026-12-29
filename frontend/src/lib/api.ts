import type {
  ChatCitation,
  CompareResponse,
  ScoringWeights,
} from "@/types/audit";
import { answerDemoQuestion } from "@/lib/demo-data";
import { exportAuditExcelClient } from "@/lib/excel-client";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

export interface BackendHealth {
  online: boolean;
  gemini_configured: boolean;
  gemini_model?: string;
}

export async function checkBackendHealth(): Promise<BackendHealth> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${API_BASE}/api/health`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) return { online: false, gemini_configured: false };
    const data = (await res.json()) as {
      gemini_configured?: boolean;
      gemini_model?: string;
    };
    return {
      online: true,
      gemini_configured: Boolean(data.gemini_configured),
      gemini_model: data.gemini_model,
    };
  } catch {
    return { online: false, gemini_configured: false };
  }
}

export async function uploadAndCompareQuotes(
  files: File[],
  weights: ScoringWeights,
  projectTitle: string
): Promise<CompareResponse> {
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));
  formData.append("weights_json", JSON.stringify(weights));
  formData.append("project_title", projectTitle);

  const response = await fetch(`${API_BASE}/api/audit/compare`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let message = `Error ${response.status} al analizar los documentos.`;
    try {
      const payload = (await response.json()) as {
        detail?: string;
        message?: string;
      };
      message = payload.detail || payload.message || message;
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(message);
  }

  return (await response.json()) as CompareResponse;
}

export async function exportAuditToExcel(
  audit: CompareResponse,
  isDemoMode: boolean
): Promise<"backend" | "client"> {
  if (!isDemoMode) {
    try {
      const res = await fetch(`${API_BASE}/api/audit/export-excel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audit_id: audit.audit_id,
          project_title: audit.project_title,
          base_currency: audit.base_currency,
          weights: audit.weights,
          quotes: audit.quotes,
          risk_findings: audit.risk_findings,
        }),
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
        anchor.href = url;
        anchor.download = `DocAudit_Gerencial_${stamp}.xlsx`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.URL.revokeObjectURL(url);
        return "backend";
      }
    } catch {
      // Gracefully fall back to SheetJS client export below
    }
  } else {
    // Even in Demo Mode, attempt OpenPyXL backend silently for styled conditional formatting if online
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${API_BASE}/api/audit/export-excel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          project_title: audit.project_title,
          base_currency: audit.base_currency,
          weights: audit.weights,
          quotes: audit.quotes,
          risk_findings: audit.risk_findings,
        }),
      });
      clearTimeout(timer);

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
        anchor.href = url;
        anchor.download = `DocAudit_Gerencial_${stamp}.xlsx`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.URL.revokeObjectURL(url);
        return "backend";
      }
    } catch {
      // Expected when deployed standalone on Vercel without Python backend
    }
  }

  exportAuditExcelClient(audit);
  return "client";
}

export async function askDocumentChat(
  question: string,
  audit: CompareResponse,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  isDemoMode: boolean
): Promise<{ answer: string; citations: ChatCitation[]; model_used: string }> {
  if (!isDemoMode) {
    const res = await fetch(`${API_BASE}/api/audit/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audit_id: audit.audit_id,
        question,
        history,
        documents: audit.documents,
      }),
    });

    if (!res.ok) {
      let message = "No se pudo consultar el asistente documental.";
      try {
        const payload = (await res.json()) as {
          detail?: string;
          message?: string;
        };
        message = payload.detail || payload.message || message;
      } catch {
        // ignore
      }
      throw new Error(message);
    }

    return (await res.json()) as {
      answer: string;
      citations: ChatCitation[];
      model_used: string;
    };
  }

  // Slight realistic delay in Demo Mode for tactile UX
  await new Promise((resolve) => setTimeout(resolve, 350));
  return answerDemoQuestion(question, audit);
}
