"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Cpu,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { GROQ_MODELS } from "@/lib/constants";
import type { CopilotMessage, PredictionResult } from "@/lib/types";
import { MarkdownText } from "./MarkdownText";

const QUICK_PROMPTS = [
  "Give me an irrigation schedule tailored to my current soil moisture and temperature.",
  "Optimize my NPK and total fertilizer dose to reduce runoff without losing yield.",
  "Suggest an IPM pesticide plan based on current humidity and region.",
  "How should I plan harvest timing and post-harvest storage for my forecasted yield?",
];

export function GroqCopilot({
  prediction,
  groqConfigured,
  selectedModel,
  onModelChange,
  offlineMode,
  onToggleOffline,
}: {
  prediction: PredictionResult | null;
  groqConfigured: boolean | null;
  selectedModel: string;
  onModelChange: (m: string) => void;
  offlineMode: boolean;
  onToggleOffline: (v: boolean) => void;
}) {
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I am your **AgriYield AI Agronomist Copilot** powered by Groq Cloud (with automatic Offline Advisor fallback). Ask about **irrigation**, **NPK fertilization**, **pesticide optimization**, or **harvest/storage planning** — I automatically include your latest Yield Studio telemetry.",
      source: groqConfigured ? "groq" : "fallback",
      model: groqConfigured ? selectedModel : "rule-based-agronomist",
      createdAt: "Now",
    },
  ]);
  const [prompt, setPrompt] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [retryCountdown, setRetryCountdown] = useState(0);
  const [rateInfo, setRateInfo] = useState<{
    remainingRequests?: string | null;
    remainingTokens?: string | null;
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const activeModelMeta =
    GROQ_MODELS.find((m) => m.id === selectedModel) ?? GROQ_MODELS[0];

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  useEffect(() => {
    if (retryCountdown <= 0) return;
    const t = setTimeout(() => setRetryCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [retryCountdown]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || streaming || retryCountdown > 0) return;

    setErrorBanner(null);
    const userMsg: CopilotMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const assistantId = `a-${Date.now()}`;
    const placeholder: CopilotMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const historyForApi = [...messages.filter((m) => m.id !== "welcome"), userMsg]
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg, placeholder]);
    setPrompt("");
    setStreaming(true);

    try {
      const res = await fetch("/api/groq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          mode: offlineMode ? "fallback" : "auto",
          prediction,
          messages: historyForApi,
        }),
      });

      if (res.status === 429) {
        const data = await res.json();
        const retry = Number(data.retryAfter ?? 30);
        setRetryCountdown(retry);
        setErrorBanner(
          data.error ??
            `Rate limited (429). Retry after ${retry}s or switch to Offline Advisor Mode.`
        );
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content:
                    data.fallbackAdvice ??
                    "Rate limit reached. Please retry after cooldown or enable Offline Advisor Mode.",
                  source: "fallback",
                  model: "rule-based-agronomist",
                }
              : m
          )
        );
        return;
      }

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        const msg = data.error ?? `Request failed (HTTP ${res.status}).`;
        setErrorBanner(msg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: `⚠️ ${msg}`, error: msg } : m
          )
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith("data:")) continue;
          try {
            const evt = JSON.parse(line.slice(5).trim());
            if (evt.type === "meta") {
              if (evt.rateLimits) setRateInfo(evt.rateLimits);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        source: evt.source,
                        model: evt.model ?? selectedModel,
                      }
                    : m
                )
              );
            } else if (evt.type === "delta" && evt.content) {
              accumulated += evt.content;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: accumulated } : m
                )
              );
            } else if (evt.type === "error") {
              setErrorBanner(evt.error);
            }
          } catch {
            // skip malformed SSE chunk
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error.";
      setErrorBanner(msg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, content: `⚠️ ${msg}`, error: msg } : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Config & Quota Panel */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl bg-white border border-[#dce4d8] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#143a28]" />
            <h2 className="text-[15px] font-bold text-[#143a28]">
              Groq Cloud Controls
            </h2>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[12px] font-semibold text-[#4b5d54]">
              Active Free-Tier Model
            </span>
            <select
              value={selectedModel}
              onChange={(e) => onModelChange(e.target.value)}
              className="w-full rounded-xl border border-[#dce4d8] bg-[#fafbf9] px-3 py-2 font-mono text-[12.5px] text-[#143a28]"
            >
              {GROQ_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.id})
                </option>
              ))}
            </select>
            <p className="text-[11.5px] text-[#6e8077]">
              {activeModelMeta.description}
            </p>
          </label>

          {/* Toggle Offline Advisor Mode */}
          <label className="flex items-center justify-between rounded-xl border border-[#dce4d8] bg-[#f5f7f3] px-3.5 py-2.5 cursor-pointer">
            <div>
              <div className="text-[12.5px] font-semibold text-[#143a28]">
                Offline Advisor Mode
              </div>
              <div className="text-[11px] text-[#6e8077]">
                Zero API quota · deterministic agronomy rules
              </div>
            </div>
            <input
              type="checkbox"
              checked={offlineMode}
              onChange={(e) => onToggleOffline(e.target.checked)}
              className="h-4 w-4 accent-[#143a28]"
            />
          </label>

          {/* Quota & Rate Limits Card */}
          <div className="rounded-xl border border-[#dce4d8] bg-[#fafbf9] p-3.5 space-y-2 text-[11.5px]">
            <div className="flex items-center justify-between font-semibold text-[#143a28]">
              <span>Free-Tier Guardrails</span>
              <span
                className={`font-mono text-[10.5px] px-2 py-0.5 rounded-full ${
                  groqConfigured
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {groqConfigured ? "KEY SET" : "NO KEY"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono text-center pt-1">
              <div className="rounded-lg bg-white border border-[#e6ece3] py-1.5">
                <div className="text-[9.5px] text-[#6e8077]">RPM</div>
                <div className="font-semibold text-[#143a28]">
                  {activeModelMeta.rpm}
                </div>
              </div>
              <div className="rounded-lg bg-white border border-[#e6ece3] py-1.5">
                <div className="text-[9.5px] text-[#6e8077]">RPD</div>
                <div className="font-semibold text-[#143a28]">
                  {activeModelMeta.rpd}
                </div>
              </div>
              <div className="rounded-lg bg-white border border-[#e6ece3] py-1.5">
                <div className="text-[9.5px] text-[#6e8077]">TPM</div>
                <div className="font-semibold text-[#143a28]">
                  {activeModelMeta.tpm.toLocaleString()}
                </div>
              </div>
            </div>
            {rateInfo && (rateInfo.remainingRequests || rateInfo.remainingTokens) && (
              <div className="text-[11px] font-mono text-[#4b5d54] pt-1 border-t border-[#e6ece3]">
                Remaining: {rateInfo.remainingRequests ?? "—"} req ·{" "}
                {rateInfo.remainingTokens ?? "—"} tok
              </div>
            )}
            <p className="text-[11px] text-[#6e8077]">
              Prompts automatically send only the last 6 messages and concise numeric telemetry to stay well inside free-tier limits.
            </p>
          </div>
        </div>

        {/* Attached Field Context Pill */}
        <div className="rounded-2xl bg-[#143a28] text-white p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
              Attached Prediction Context
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-300" />
          </div>
          {prediction ? (
            <div className="space-y-1.5 text-[12.5px]">
              <div className="font-semibold">
                {prediction.cropType} · {prediction.region}
              </div>
              <div className="font-mono text-[12px] text-emerald-200">
                RF: {prediction.randomForest.predictedYield} t/ha · LR:{" "}
                {prediction.linearRegression.predictedYield} t/ha
              </div>
              <div className="font-mono text-[11px] text-emerald-100/80">
                {prediction.input.temperature}°C · {prediction.input.rainfall}mm ·
                pH {prediction.input.soilPh} · Moist {prediction.input.soilMoisture}% ·
                NPK {prediction.input.nitrogen}/{prediction.input.phosphorus}/
                {prediction.input.potassium}
              </div>
            </div>
          ) : (
            <p className="text-[12px] text-emerald-100/80">
              No field prediction loaded yet. Visit the Yield Studio to attach soil &amp; weather telemetry.
            </p>
          )}
        </div>
      </aside>

      {/* Right Chat Stream Panel */}
      <section className="lg:col-span-8 flex flex-col rounded-2xl bg-white border border-[#dce4d8] overflow-hidden min-h-[600px] max-h-[760px]">
        {/* Chat Header */}
        <div className="flex items-center justify-between border-b border-[#dce4d8] bg-[#f5f7f3] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#143a28] text-amber-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-[15px] font-bold text-[#143a28]">
                AgriYield AI Agronomist Copilot
              </h1>
              <p className="text-[11px] text-[#6e8077]">
                Server-side Groq proxy (`GROQ_API_KEY` never leaves the server)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setMessages((prev) => prev.filter((m) => m.id === "welcome"))
            }
            className="inline-flex items-center gap-1 rounded-lg border border-[#dce4d8] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#4b5d54] hover:text-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>

        {/* Rate limit / error notice */}
        {errorBanner && (
          <div className="mx-4 mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#d97706]" />
            <div>
              {errorBanner}
              {retryCountdown > 0 && (
                <span className="ml-1.5 font-mono font-semibold">
                  (Cooldown: {retryCountdown}s)
                </span>
              )}
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#eef2eb] text-[#143a28]">
                    <Bot className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    isUser
                      ? "bg-[#143a28] text-white text-[13.5px] leading-relaxed"
                      : "bg-[#fafbf9] border border-[#dce4d8]"
                  }`}
                >
                  {isUser ? (
                    <p>{msg.content}</p>
                  ) : msg.content ? (
                    <MarkdownText content={msg.content} />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#6e8077]">
                      <span className="h-2 w-2 rounded-full bg-[#16a34a] animate-pulse" />
                      Thinking...
                    </span>
                  )}

                  {!isUser && msg.model && (
                    <div className="mt-2 pt-2 border-t border-[#e6ece3] flex items-center justify-between gap-4 text-[10.5px] font-mono text-[#6e8077]">
                      <span>
                        {msg.source === "groq" ? "Groq Live" : "Offline Advisor"} ·{" "}
                        {msg.model}
                      </span>
                      <span>{msg.createdAt}</span>
                    </div>
                  )}
                </div>
                {isUser && (
                  <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-900">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}
          <div ref={scrollEndRef} />
        </div>

        {/* Quick Prompts */}
        <div className="border-t border-[#eef2eb] bg-[#fafbf9] px-4 py-2.5 flex gap-2 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={streaming || retryCountdown > 0}
              onClick={() => sendMessage(q)}
              className="shrink-0 rounded-full border border-[#dce4d8] bg-white px-3 py-1 text-[11.5px] font-medium text-[#37473f] hover:border-[#143a28]/40 hover:text-[#143a28] disabled:opacity-50"
            >
              {q.length > 48 ? `${q.slice(0, 48)}…` : q}
            </button>
          ))}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(prompt);
          }}
          className="border-t border-[#dce4d8] bg-white p-3.5 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about irrigation, NPK doses, IPM pests, or harvest timing..."
            className="flex-1 rounded-xl border border-[#dce4d8] bg-[#fafbf9] px-4 py-2.5 text-[13.5px] text-[#143a28] placeholder:text-[#84958c] focus:border-[#143a28] focus:outline-none"
          />
          <button
            type="submit"
            disabled={streaming || !prompt.trim() || retryCountdown > 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#143a28] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#1c4e36] disabled:opacity-50 transition-colors"
          >
            <Send className="h-4 w-4" />
            {retryCountdown > 0 ? `${retryCountdown}s` : "Send"}
          </button>
        </form>
      </section>
    </div>
  );
}
