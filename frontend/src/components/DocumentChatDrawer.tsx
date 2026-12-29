"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpenCheck,
  FileText,
  SendHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type {
  ChatCitation,
  ChatMessageItem,
  CompareResponse,
} from "@/types/audit";
import { SUGGESTED_CHAT_QUESTIONS } from "@/lib/demo-data";
import { askDocumentChat } from "@/lib/api";

interface DocumentChatDrawerProps {
  audit: CompareResponse;
  isDemoMode: boolean;
  isOpen: boolean;
  onClose: () => void;
}

export function DocumentChatDrawer({
  audit,
  isDemoMode,
  isOpen,
  onClose,
}: DocumentChatDrawerProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: "welcome-msg",
      role: "assistant",
      content:
        "Estoy listo para responder preguntas sobre las cotizaciones cargadas. Cada respuesta incluye citas exactas de archivo y número de página (ej. [Archivo.pdf, pág. 3]).",
      timestamp: "Ahora",
    },
  ]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [activeCitation, setActiveCitation] = useState<ChatCitation | null>(
    null
  );
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isSending) return;

    const userMsg: ChatMessageItem = {
      id: `u-${Date.now()}`,
      role: "user",
      content: question,
      timestamp: new Date().toLocaleTimeString("es-PE", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const nextHistory = [...messages, userMsg]
      .filter((m) => m.id !== "welcome-msg")
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsSending(true);
    setActiveCitation(null);

    try {
      const response = await askDocumentChat(
        question,
        audit,
        nextHistory,
        isDemoMode
      );
      const assistantMsg: ChatMessageItem = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: response.answer,
        citations: response.citations,
        model_used: response.model_used,
        timestamp: new Date().toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg: ChatMessageItem = {
        id: `e-${Date.now()}`,
        role: "assistant",
        content:
          err instanceof Error
            ? `Error en consulta documental: ${err.message}`
            : "Ocurrió un error al consultar los documentos.",
        timestamp: "Error",
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <aside className="flex h-[calc(100vh-5.5rem)] flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xs lg:sticky lg:top-20">
      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#059669] text-white">
            <BookOpenCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">
              Chat Documental con Citas
            </h3>
            <p className="text-[11px] text-[#475569]">
              {audit.quotes.length} PDFs indexados por página
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de chat"
          className="rounded-md p-1 text-[#475569] transition hover:bg-slate-200/70 hover:text-[#0F172A]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Suggested Prompts */}
      <div className="border-b border-[#E2E8F0] bg-white px-4 py-3">
        <p className="mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
          <Sparkles className="h-3 w-3 text-[#059669]" />
          Preguntas rápidas
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_CHAT_QUESTIONS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => void sendQuestion(prompt)}
              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-left text-[11px] font-medium text-[#334155] transition hover:border-[#059669] hover:bg-emerald-50 hover:text-emerald-900 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === "user"
                  ? "bg-[#334155] text-white"
                  : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
              }`}
            >
              <div className="whitespace-pre-line">{msg.content}</div>

              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-2.5 border-t border-[#E2E8F0] pt-2">
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                    Fuentes verificadas (clic para ver extracto)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.citations.map((cit, idx) => {
                      const isSelected =
                        activeCitation?.document_name === cit.document_name &&
                        activeCitation?.page === cit.page &&
                        activeCitation?.excerpt === cit.excerpt;
                      return (
                        <button
                          key={`${cit.document_name}-${cit.page}-${idx}`}
                          type="button"
                          onClick={() =>
                            setActiveCitation(isSelected ? null : cit)
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium transition ${
                            isSelected
                              ? "border-[#059669] bg-emerald-600 text-white"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          }`}
                        >
                          <FileText className="h-2.5 w-2.5" />
                          <span>
                            [{cit.document_name}, pág. {cit.page}]
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <span className="mt-1 px-1 text-[10px] text-[#475569]">
              {msg.role === "user" ? "Tú" : msg.model_used || "Auditor IA"} ·{" "}
              {msg.timestamp}
            </span>
          </div>
        ))}

        {isSending && (
          <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#475569]">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#059669]/30 border-t-[#059669]" />
            <span>Buscando cláusulas y verificando citas de página...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Selected Citation Excerpt Popover */}
      {activeCitation && (
        <div className="border-t border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-emerald-900">
              [{activeCitation.document_name}, pág. {activeCitation.page}]
            </span>
            <button
              type="button"
              onClick={() => setActiveCitation(null)}
              className="text-emerald-800 hover:text-emerald-950"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 italic leading-relaxed text-emerald-950">
            &ldquo;{activeCitation.excerpt}&rdquo;
          </p>
        </div>
      )}

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(input);
        }}
        className="border-t border-[#E2E8F0] bg-white p-3"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pregunta sobre garantías, pagos, exclusiones..."
            className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            aria-label="Enviar consulta"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#059669] text-white transition hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SendHorizontal className="h-4 w-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}
