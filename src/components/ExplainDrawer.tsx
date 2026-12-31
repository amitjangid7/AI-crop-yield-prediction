"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { GROQ_MODELS } from "@/lib/constants";
import type { PredictionResult } from "@/lib/types";
import { MarkdownText } from "./MarkdownText";

export function ExplainDrawer({
  open,
  onClose,
  prediction,
  selectedModel,
  onModelChange,
  offlineMode,
  onToggleOffline,
}: {
  open: boolean;
  onClose: () => void;
  prediction: PredictionResult | null;
  selectedModel: string;
  onModelChange: (m: string) => void;
  offlineMode: boolean;
  onToggleOffline: (v: boolean) => void;
}) {
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<"groq" | "fallback" | null>(null);
  const [activeModel, setActiveModel] = useState<string>(selectedModel);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);

  useEffect(() => {
    if (retryCountdown <= 0) return;
    const t = setTimeout(() => setRetryCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [retryCountdown]);

  const runExplanation = useCallback(
    async (forceFallback = false) => {
      if (!prediction) return;
      setLoading(true);
      setContent("");
      setError(null);
      setNotice(null);

      try {
        const res = await fetch("/api/groq", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: selectedModel,
            mode: forceFallback || offlineMode ? "fallback" : "auto",
            prediction,
            messages: [
              {
                role: "user",
                content:
                  "Explain this crop yield prediction concisely with 4 action sections: 1) Irrigation & Moisture, 2) Soil pH & NPK Fertilization, 3) Pesticide/IPM Optimization, 4) Harvest & Storage Planning. Reference the exact numeric drivers.",
              },
            ],
          }),
        });

        if (res.status === 429) {
          const data = await res.json();
          const retry = Number(data.retryAfter ?? 30);
          setRetryCountdown(retry);
          setError(data.error ?? "Groq Cloud rate limit reached (429).");
          if (data.fallbackAdvice) {
            setContent(data.fallbackAdvice);
            setSource("fallback");
            setActiveModel("rule-based-agronomist");
          }
          return;
        }

        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          setError(data.error ?? `Request failed (HTTP ${res.status}).`);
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
                setSource(evt.source);
                setActiveModel(evt.model ?? selectedModel);
                if (evt.reason) setNotice(evt.reason);
              } else if (evt.type === "delta" && evt.content) {
                accumulated += evt.content;
                setContent(accumulated);
              } else if (evt.type === "error") {
                setError(evt.error);
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to explain prediction."
        );
      } finally {
        setLoading(false);
      }
    },
    [prediction, selectedModel, offlineMode]
  );

  useEffect(() => {
    if (open && prediction) {
      runExplanation();
    }
  }, [open, prediction, runExplanation]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Explain This Prediction"
    >
      <div
        className="absolute inset-0 bg-black/35 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl border-l border-[#dce4d8]">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#dce4d8] px-6 py-4 bg-[#f5f7f3]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#d97706]" />
              <h2 className="text-[16px] font-bold text-[#143a28]">
                Explain This Prediction
              </h2>
            </div>
            <p className="text-[12px] text-[#4b5d54]">
              {prediction
                ? `${prediction.cropType} · ${prediction.region} · RF ${prediction.randomForest.predictedYield} t/ha`
                : "Run a prediction first to inspect drivers."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#4b5d54] hover:bg-white hover:text-[#143a28] transition-colors"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce4d8] px-6 py-2.5 text-[12px]">
          <div className="flex items-center gap-2">
            <select
              aria-label="Select Groq model"
              value={selectedModel}
              onChange={(e) => onModelChange(e.target.value)}
              className="rounded-lg border border-[#dce4d8] bg-white px-2.5 py-1 text-[12px] font-mono text-[#143a28]"
            >
              {GROQ_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#4b5d54]">
              <input
                type="checkbox"
                checked={offlineMode}
                onChange={(e) => onToggleOffline(e.target.checked)}
                className="accent-[#143a28]"
              />
              Offline Advisor
            </label>
          </div>

          <button
            type="button"
            disabled={loading || !prediction || retryCountdown > 0}
            onClick={() => runExplanation(false)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#143a28] px-2.5 py-1 text-[11.5px] font-medium text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            {retryCountdown > 0 ? `Retry in ${retryCountdown}s` : "Regenerate"}
          </button>
        </div>

        {/* Telemetry Drivers Summary */}
        {prediction && (
          <div className="px-6 py-3 bg-[#fafbf9] border-b border-[#e6ece3] grid grid-cols-3 gap-2 text-[11.5px]">
            {prediction.topDrivers.slice(0, 3).map((d) => (
              <div
                key={d.feature}
                className="rounded-lg border border-[#dce4d8] bg-white px-2.5 py-1.5"
              >
                <div className="text-[#6e8077] truncate">{d.label}</div>
                <div className="font-mono font-semibold text-[#143a28]">
                  {d.value} {d.unit}{" "}
                  <span className="text-[#16a34a] font-normal">
                    ({Math.round(d.importance * 100)}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {source && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#dce4d8] bg-[#f5f7f3] px-3 py-1 text-[11px] font-mono text-[#3b4d44]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#16a34a]" />
              {source === "groq" ? `Groq Live · ${activeModel}` : "Offline Rule-Based Fallback"}
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] text-amber-900">
              {notice}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-900">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="space-y-1.5">
                <p>{error}</p>
                {retryCountdown > 0 && (
                  <button
                    type="button"
                    onClick={() => runExplanation(true)}
                    className="font-semibold underline underline-offset-2 text-rose-800"
                  >
                    Use Offline Advisor now
                  </button>
                )}
              </div>
            </div>
          )}

          {loading && !content ? (
            <div className="space-y-3 animate-pulse pt-2">
              <div className="h-4 w-1/2 rounded bg-[#dce4d8]" />
              <div className="h-3 w-full rounded bg-[#eef2eb]" />
              <div className="h-3 w-5/6 rounded bg-[#eef2eb]" />
              <div className="h-3 w-2/3 rounded bg-[#eef2eb]" />
              <div className="h-4 w-2/5 rounded bg-[#dce4d8] mt-4" />
              <div className="h-3 w-full rounded bg-[#eef2eb]" />
              <div className="h-3 w-4/5 rounded bg-[#eef2eb]" />
            </div>
          ) : (
            <MarkdownText content={content} />
          )}
        </div>
      </aside>
    </div>
  );
}
