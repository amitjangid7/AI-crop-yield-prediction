"use client";

import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  DollarSign,
  Gauge,
  GraduationCap,
  Layers,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DISSERTATION_META } from "@/lib/constants";
import type { AnalyticsResponse, AppTab, PredictionResult } from "@/lib/types";

export function OverviewDashboard({
  analytics,
  latestPrediction,
  onNavigate,
  onOpenExplain,
}: {
  analytics: AnalyticsResponse | null;
  latestPrediction: PredictionResult | null;
  onNavigate: (tab: AppTab) => void;
  onOpenExplain: () => void;
}) {
  const headline = DISSERTATION_META.headlineMetrics;
  const topDriversChart = (analytics?.featureImportance ?? []).slice(0, 6).map((d) => ({
    name: d.label.replace(" (N)", "").replace(" (P)", "").replace(" (K)", ""),
    importance: Math.round(d.importance * 1000) / 10,
  }));

  const cropBars = analytics?.cropAverages ?? [];

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#1d4a34]/20 bg-[#143a28] text-white shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 20%, #34d399 0%, transparent 45%), radial-gradient(circle at 12% 90%, #d97706 0%, transparent 38%)",
          }}
        />
        <div className="relative px-6 py-9 sm:px-10 sm:py-12 lg:grid lg:grid-cols-12 lg:gap-8 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11.5px] font-medium text-emerald-200">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>
                B.Tech CSE (AI &amp; ML) Dissertation · {DISSERTATION_META.submissionDate}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12]">
              AI-Driven Crop Yield Prediction Using Weather &amp; Soil Data
            </h1>

            <p className="max-w-2xl text-[15px] leading-relaxed text-emerald-100/85">
              Interactive precision agriculture workbench built from the research of{" "}
              <span className="font-semibold text-white">
                {DISSERTATION_META.author}
              </span>{" "}
              ({DISSERTATION_META.institution}). Combines a baseline Linear Regression
              prototype, a Random Forest ensemble, 13-variable correlation analytics,
              and a streaming Groq AI agronomist copilot.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("predict")}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-[13.5px] font-semibold text-[#0d2b1c] hover:bg-emerald-300 transition-colors shadow-xs"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Open Yield Studio
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("analytics")}
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/20 px-4 py-2.5 text-[13.5px] font-medium text-white hover:bg-white/15 transition-colors"
              >
                <BarChart3 className="h-4 w-4" />
                Explore Correlation Matrix
              </button>
              <button
                type="button"
                onClick={() => onNavigate("copilot")}
                className="inline-flex items-center gap-2 rounded-xl bg-white/5 border border-white/15 px-4 py-2.5 text-[13.5px] font-medium text-emerald-100 hover:bg-white/10 transition-colors"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                Ask AI Copilot
              </button>
            </div>
          </div>

          {/* Live Snapshot Card */}
          <div className="mt-8 lg:mt-0 lg:col-span-5">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-emerald-100 uppercase tracking-wider">
                  Active Field Telemetry
                </span>
                <span className="font-mono rounded-full bg-emerald-400/20 text-emerald-200 px-2.5 py-0.5 text-[11px]">
                  {latestPrediction ? `${latestPrediction.latencyMs} ms` : "Ready"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-black/20 p-3.5">
                  <div className="text-[11px] text-emerald-200/80">Random Forest Est.</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {latestPrediction
                      ? `${latestPrediction.randomForest.predictedYield}`
                      : "3.42"}{" "}
                    <span className="text-[12px] font-normal text-emerald-200">t/ha</span>
                  </div>
                </div>
                <div className="rounded-xl bg-black/20 p-3.5">
                  <div className="text-[11px] text-emerald-200/80">Linear Prototype</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-emerald-100">
                    {latestPrediction
                      ? `${latestPrediction.linearRegression.predictedYield}`
                      : "3.25"}{" "}
                    <span className="text-[12px] font-normal text-emerald-200">t/ha</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-black/15 px-3.5 py-2.5 text-[12.5px]">
                <span className="text-emerald-100/90">
                  {latestPrediction?.cropType ?? "Wheat"} ·{" "}
                  {latestPrediction?.region ?? "Indo-Gangetic Plain (UP)"}
                </span>
                <button
                  type="button"
                  onClick={onOpenExplain}
                  className="font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4"
                >
                  Explain
                </button>
              </div>

              <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[11px] text-emerald-200/75">
                <span>Prototype benchmark (p.10): 3.25 t/ha</span>
                <span className="font-mono">Roll: {DISSERTATION_META.rollNo}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Headline Metrics Grid (Exact Dissertation Figures) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#dce4d8] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#6e8077]">
              RF Explained Variance
            </span>
            <div className="rounded-lg bg-emerald-50 p-2 text-[#16a34a]">
              <Gauge className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-[#143a28]">
            {headline.explainedVariancePct}%
          </div>
          <p className="mt-1.5 text-[12.5px] text-[#4b5d54]">
            Dissertation Random Forest benchmark vs traditional linear trendlines.
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#dce4d8] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#6e8077]">
              Inference Latency
            </span>
            <div className="rounded-lg bg-sky-50 p-2 text-sky-700">
              <Zap className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-[#143a28]">
            {headline.inferenceLabel}
          </div>
          <p className="mt-1.5 text-[12.5px] text-[#4b5d54]">
            {headline.inferenceSubtitle} for field-scale &amp; batch CSV scoring.
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#dce4d8] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#6e8077]">
              Yield Gain Potential
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-[#d97706]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-[#143a28]">
            +{headline.yieldImprovementPct}%
          </div>
          <p className="mt-1.5 text-[12.5px] text-[#4b5d54]">
            Estimated productivity lift from AI-guided irrigation &amp; NPK timing.
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#dce4d8] p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#6e8077]">
              Economic Impact
            </span>
            <div className="rounded-lg bg-emerald-50 p-2 text-[#143a28]">
              <DollarSign className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-[#143a28]">
            ~${headline.economicValueUsdPerHa}
            <span className="text-[14px] font-medium text-[#6e8077]">/ha</span>
          </div>
          <p className="mt-1.5 text-[12.5px] text-[#4b5d54]">
            Quantified per-hectare value reported in dissertation conclusions.
          </p>
        </div>
      </section>

      {/* Mini Analytics Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#dce4d8] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[16px] font-bold text-[#143a28]">
                Top Yield Drivers (Live Random Forest)
              </h2>
              <p className="text-[12.5px] text-[#6e8077]">
                Variance-reduction importance across {analytics?.datasetRowCount ?? 360} multi-modal records
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="text-[12.5px] font-semibold text-[#16a34a] hover:text-[#143a28] flex items-center gap-1"
            >
              Full Analytics <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topDriversChart}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e6ece3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#4b5d54" }}
                  unit="%"
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={108}
                  tick={{ fontSize: 12, fill: "#16211c" }}
                />
                <Tooltip
                  formatter={(value: number) => [`${value}%`, "Importance"]}
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#dce4d8",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="importance" fill="#143a28" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#dce4d8] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[16px] font-bold text-[#143a28]">
                Mean Yield by Crop Profile
              </h2>
              <p className="text-[12.5px] text-[#6e8077]">
                Scaled across regional sample cohorts (t/ha)
              </p>
            </div>
            <Layers className="h-4 w-4 text-[#6e8077]" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cropBars} margin={{ top: 4, right: 8, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6ece3" vertical={false} />
                <XAxis dataKey="crop" tick={{ fontSize: 11, fill: "#4b5d54" }} />
                <YAxis tick={{ fontSize: 11, fill: "#4b5d54" }} />
                <Tooltip
                  formatter={(value: number) => [`${value} t/ha`, "Avg Yield"]}
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#dce4d8",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="avgYield" fill="#16a34a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Workflow Cards & Research Attribution */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate("predict")}
          className="group text-left rounded-2xl bg-white border border-[#dce4d8] p-5 hover:border-[#143a28]/40 hover:shadow-xs transition-all"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef2eb] text-[#143a28] group-hover:bg-[#143a28] group-hover:text-white transition-colors">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-[15px] font-bold text-[#143a28]">
            Multi-Modal Prediction Studio
          </h3>
          <p className="mt-1 text-[13px] text-[#4b5d54] leading-relaxed">
            Adjust weather, soil pH, NPK, and crop/region inputs, compare baseline vs
            adjusted scenarios, or score batch CSV uploads.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("copilot")}
          className="group text-left rounded-2xl bg-white border border-[#dce4d8] p-5 hover:border-[#143a28]/40 hover:shadow-xs transition-all"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#d97706] group-hover:bg-[#d97706] group-hover:text-white transition-colors">
            <Sparkles className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-[15px] font-bold text-[#143a28]">
            Groq AI Agronomist Copilot
          </h3>
          <p className="mt-1 text-[13px] text-[#4b5d54] leading-relaxed">
            Streaming recommendations for irrigation, NPK fertilization, IPM pesticide
            tuning, and harvest storage with free-tier rate-limit guardrails.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("docs")}
          className="group text-left rounded-2xl bg-white border border-[#dce4d8] p-5 hover:border-[#143a28]/40 hover:shadow-xs transition-all"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#16a34a] group-hover:bg-[#16a34a] group-hover:text-white transition-colors">
            <BookOpen className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-[15px] font-bold text-[#143a28]">
            Dissertation Docs &amp; Roadmap
          </h3>
          <p className="mt-1 text-[13px] text-[#4b5d54] leading-relaxed">
            Review scope, Python prototype code, current limitations, rural
            deployment challenges, IoT/satellite roadmap, and 9 citations.
          </p>
        </button>
      </section>

      {/* Metadata & Institutional Credits */}
      <footer className="rounded-2xl border border-[#dce4d8] bg-white px-6 py-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-[#eef2eb] p-2 text-[#143a28]">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[13.5px] font-bold text-[#143a28]">
                {DISSERTATION_META.title}
              </div>
              <div className="text-[12px] text-[#4b5d54] mt-0.5">
                Submitted by <span className="font-semibold">{DISSERTATION_META.author}</span> ·{" "}
                {DISSERTATION_META.degree} · {DISSERTATION_META.institution} ·{" "}
                {DISSERTATION_META.location} · {DISSERTATION_META.contact}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {DISSERTATION_META.partners.map((partner) => (
              <span
                key={partner}
                className="rounded-full border border-[#dce4d8] bg-[#f5f7f3] px-2.5 py-1 text-[11px] font-medium text-[#3b4d44]"
              >
                {partner}
              </span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
