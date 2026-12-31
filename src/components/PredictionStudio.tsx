"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  GitCompare,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CROP_PROFILES,
  DEFAULT_CROP_INPUT,
  FEATURE_META,
  REGIONS,
} from "@/lib/constants";
import { parseUploadedCsv } from "@/lib/validation";
import type {
  BatchPredictionRow,
  CropInput,
  CropType,
  NumericFeatureKey,
  PredictionResult,
  RegionName,
} from "@/lib/types";
import { PredictionResultSkeleton } from "./ui/Skeletons";

const FEATURE_GROUPS: Array<{
  title: string;
  subtitle: string;
  keys: NumericFeatureKey[];
}> = [
  {
    title: "Weather Telemetry",
    subtitle: "Atmospheric & climate signals",
    keys: ["Temp", "Rainfall", "Humidity", "Sunshine_Hrs"],
  },
  {
    title: "Soil Properties",
    subtitle: "Physical & chemical health",
    keys: ["Soil_pH", "Organic_Mat", "Soil_Moist"],
  },
  {
    title: "Nutrients (NPK) & Management",
    subtitle: "Macronutrients & field inputs",
    keys: ["Nitrogen", "Phosphorus", "Potassium", "Fertilizer", "Pesticide"],
  },
];

export function PredictionStudio({
  input,
  onInputChange,
  prediction,
  loading,
  error,
  onRunPrediction,
  onOpenExplain,
}: {
  input: CropInput;
  onInputChange: (next: CropInput) => void;
  prediction: PredictionResult | null;
  loading: boolean;
  error: string | null;
  onRunPrediction: (override?: CropInput) => Promise<PredictionResult | null>;
  onOpenExplain: () => void;
}) {
  const [subMode, setSubMode] = useState<"single" | "compare" | "batch">("single");

  // Scenario comparison state
  const [scenarioB, setScenarioB] = useState<CropInput>({
    ...DEFAULT_CROP_INPUT,
    soilMoisture: 40,
    phosphorus: 58,
    nitrogen: 98,
    fertilizer: 125,
    pesticide: 18,
  });
  const [scenarioBResult, setScenarioBResult] = useState<PredictionResult | null>(null);
  const [comparing, setComparing] = useState(false);

  // Batch CSV state
  const [batchRows, setBatchRows] = useState<BatchPredictionRow[]>([]);
  const [batchSummary, setBatchSummary] = useState<{
    count: number;
    avgYield: number;
    totalEstimatedRevenueUsd: number;
    latencyMs: number;
  } | null>(null);
  const [batchWarnings, setBatchWarnings] = useState<string[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);

  const selectedCrop = CROP_PROFILES[input.cropType];
  const selectedRegion = REGIONS.find((r) => r.name === input.region) ?? REGIONS[0];

  const updateField = (key: keyof CropInput, value: number | string) => {
    onInputChange({ ...input, [key]: value } as CropInput);
  };

  const applyPreset = (name: "dissertation" | "heatStress" | "optimized") => {
    if (name === "dissertation") {
      onInputChange({ ...DEFAULT_CROP_INPUT });
    } else if (name === "heatStress") {
      onInputChange({
        ...DEFAULT_CROP_INPUT,
        temperature: 34,
        rainfall: 115,
        humidity: 42,
        soilMoisture: 22,
        soilPh: 7.4,
        phosphorus: 32,
        fertilizer: 185,
      });
    } else {
      onInputChange({
        ...DEFAULT_CROP_INPUT,
        temperature: 24,
        rainfall: 205,
        humidity: 62,
        sunshineHours: 7.8,
        soilPh: 6.5,
        organicMatter: 3.9,
        soilMoisture: 40,
        nitrogen: 102,
        phosphorus: 58,
        potassium: 72,
        fertilizer: 125,
        pesticide: 18,
      });
    }
  };

  const handleRunComparison = async () => {
    setComparing(true);
    try {
      const [, resB] = await Promise.all([
        onRunPrediction(input),
        fetch("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "single", input: scenarioB }),
        }).then((r) => (r.ok ? r.json() : null)),
      ]);
      if (resB) setScenarioBResult(resB);
    } finally {
      setComparing(false);
    }
  };

  const handleCsvUpload = async (file: File) => {
    setBatchError(null);
    setBatchWarnings([]);
    setBatchLoading(true);
    try {
      const text = await file.text();
      const { rows, warnings } = parseUploadedCsv(text);
      setBatchWarnings(warnings);
      if (rows.length === 0) {
        setBatchError("No valid data rows found in the uploaded CSV.");
        setBatchRows([]);
        setBatchSummary(null);
        return;
      }

      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "batch", rows }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBatchError(data.error ?? "Batch scoring failed.");
        return;
      }

      setBatchRows(data.results ?? []);
      setBatchSummary({
        count: data.count,
        avgYield: data.avgYield,
        totalEstimatedRevenueUsd: data.totalEstimatedRevenueUsd,
        latencyMs: data.latencyMs,
      });
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : "Unable to read CSV.");
    } finally {
      setBatchLoading(false);
    }
  };

  const downloadSampleCsv = () => {
    const sample = [
      "Temp,Rainfall,Humidity,Sunshine_Hrs,Soil_pH,Organic_Mat,Nitrogen,Phosphorus,Potassium,Soil_Moist,Fertilizer,Pesticide,Crop_Type,Region",
      '27,200,64,7.4,6.5,3.2,88,50,62,34,130,20,Wheat,"Indo-Gangetic Plain (UP)"',
      '24,215,68,7.1,6.4,3.8,96,56,68,40,120,18,Rice,"Eastern Delta (WB)"',
      '32,125,44,9.2,7.3,2.1,65,34,48,24,180,28,Cotton,"Deccan Plateau (MH)"',
      '25,190,60,8.0,6.6,3.5,90,52,64,37,125,16,Maize,"Punjab Wheat Belt"',
      '26,185,62,7.6,6.5,3.4,84,48,60,36,115,19,Soybean,"Central Highlands (MP)"',
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agriyield_batch_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadBatchResults = () => {
    if (batchRows.length === 0) return;
    const header =
      "Row,Crop_Type,Region,Temp_C,Rainfall_mm,Soil_pH,Soil_Moisture_pct,LR_Yield_t_ha,RF_Yield_t_ha,CI_Low,CI_High,Gross_Revenue_USD_ha";
    const lines = batchRows.map((r) =>
      [
        r.rowIndex,
        r.cropType,
        `"${r.region}"`,
        r.temperature,
        r.rainfall,
        r.soilPh,
        r.soilMoisture,
        r.lrYield,
        r.rfYield,
        r.confidenceLow,
        r.confidenceHigh,
        r.grossRevenuePerHa,
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agriyield_predictions.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const compareChartData =
    prediction && scenarioBResult
      ? [
          {
            model: "Linear Regression",
            Baseline: prediction.linearRegression.predictedYield,
            Adjusted: scenarioBResult.linearRegression.predictedYield,
          },
          {
            model: "Random Forest",
            Baseline: prediction.randomForest.predictedYield,
            Adjusted: scenarioBResult.randomForest.predictedYield,
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      {/* Studio Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#143a28]">
            Multi-Modal Yield Prediction Studio
          </h1>
          <p className="text-[13.5px] text-[#4b5d54]">
            Runs both the dissertation&apos;s Linear Regression prototype and a Random Forest ensemble regressor in real time.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#dce4d8] bg-white p-1 self-start">
          {[
            { id: "single", label: "Single Field", icon: Play },
            { id: "compare", label: "Scenario A vs B", icon: GitCompare },
            { id: "batch", label: "Batch CSV", icon: FileSpreadsheet },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubMode(tab.id as "single" | "compare" | "batch")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  active
                    ? "bg-[#143a28] text-white"
                    : "text-[#4b5d54] hover:text-[#143a28]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SINGLE FIELD MODE */}
      {subMode === "single" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Inputs */}
          <div className="xl:col-span-7 space-y-5">
            {/* Categorical Selectors & Presets */}
            <div className="rounded-2xl bg-white border border-[#dce4d8] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-bold text-[#143a28]">
                  Crop &amp; Geographic Context
                </h2>
                <div className="flex flex-wrap gap-1.5 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => applyPreset("dissertation")}
                    className="rounded-lg border border-[#dce4d8] bg-[#f5f7f3] px-2.5 py-1 font-medium text-[#37473f] hover:border-[#143a28]/40"
                  >
                    Dissertation Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset("optimized")}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    Optimal Targets
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset("heatStress")}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-800 hover:bg-amber-100"
                  >
                    Heat Stress
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-[12px] font-semibold text-[#4b5d54]">
                    Crop Type
                  </span>
                  <select
                    value={input.cropType}
                    onChange={(e) => updateField("cropType", e.target.value as CropType)}
                    className="w-full rounded-xl border border-[#dce4d8] bg-[#fafbf9] px-3 py-2 text-[13.5px] font-medium text-[#143a28] focus:border-[#143a28] focus:outline-none"
                  >
                    {Object.keys(CROP_PROFILES).map((crop) => (
                      <option key={crop} value={crop}>
                        {crop} ({CROP_PROFILES[crop as CropType].season})
                      </option>
                    ))}
                  </select>
                  <span className="block text-[11px] text-[#6e8077]">
                    Ideal pH {selectedCrop.idealPh} · Temp {selectedCrop.idealTemp} · $
                    {selectedCrop.pricePerTonUsd}/t
                  </span>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-[12px] font-semibold text-[#4b5d54]">
                    Agricultural Region
                  </span>
                  <select
                    value={input.region}
                    onChange={(e) => updateField("region", e.target.value as RegionName)}
                    className="w-full rounded-xl border border-[#dce4d8] bg-[#fafbf9] px-3 py-2 text-[13.5px] font-medium text-[#143a28] focus:border-[#143a28] focus:outline-none"
                  >
                    {REGIONS.map((reg) => (
                      <option key={reg.name} value={reg.name}>
                        {reg.name}
                      </option>
                    ))}
                  </select>
                  <span className="block text-[11px] text-[#6e8077]">
                    {selectedRegion.climateZone} · {selectedRegion.soilType}
                  </span>
                </label>
              </div>
            </div>

            {/* Numeric Feature Groups */}
            {FEATURE_GROUPS.map((group) => (
              <div
                key={group.title}
                className="rounded-2xl bg-white border border-[#dce4d8] p-5 space-y-4"
              >
                <div>
                  <h3 className="text-[14px] font-bold text-[#143a28]">
                    {group.title}
                  </h3>
                  <p className="text-[12px] text-[#6e8077]">{group.subtitle}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                  {group.keys.map((key) => {
                    const meta = FEATURE_META[key];
                    const val = Number(input[meta.inputKey]);
                    const inOptimal =
                      val >= meta.optimalMin && val <= meta.optimalMax;
                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12.5px]">
                          <span className="font-medium text-[#2a3931]">
                            {meta.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                inOptimal ? "bg-[#16a34a]" : "bg-[#d97706]"
                              }`}
                              title={`Optimal: ${meta.optimalMin}–${meta.optimalMax} ${meta.unit}`}
                            />
                            <input
                              type="number"
                              value={val}
                              min={meta.min}
                              max={meta.max}
                              step={meta.step}
                              aria-label={meta.label}
                              onChange={(e) => {
                                const parsed = Number(e.target.value);
                                if (Number.isFinite(parsed)) {
                                  updateField(meta.inputKey, parsed);
                                }
                              }}
                              className="w-16 rounded-md border border-[#dce4d8] bg-[#fafbf9] px-1.5 py-0.5 text-right font-mono text-[12px] text-[#143a28]"
                            />
                            <span className="text-[11px] text-[#6e8077] w-10">
                              {meta.unit}
                            </span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={meta.min}
                          max={meta.max}
                          step={meta.step}
                          value={val}
                          onChange={(e) =>
                            updateField(meta.inputKey, Number(e.target.value))
                          }
                          className="w-full h-1.5 rounded-lg cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] font-mono text-[#84958c]">
                          <span>{meta.min}</span>
                          <span>
                            target {meta.optimalMin}–{meta.optimalMax}
                          </span>
                          <span>{meta.max}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => onRunPrediction(input)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#143a28] px-5 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#1c4e36] disabled:opacity-60 transition-colors shadow-xs"
              >
                <Play className="h-4 w-4" />
                {loading ? "Running Models..." : "Run Dual-Model Prediction"}
              </button>
              <button
                type="button"
                onClick={() => applyPreset("dissertation")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce4d8] bg-white px-4 py-2.5 text-[13px] font-medium text-[#4b5d54] hover:text-[#143a28]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
            </div>
          </div>

          {/* Right: Prediction Outputs */}
          <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
                {error}
              </div>
            )}

            {loading && !prediction ? (
              <PredictionResultSkeleton />
            ) : prediction ? (
              <div className="rounded-2xl bg-white border border-[#dce4d8] p-6 space-y-5 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#6e8077]">
                      Ensemble Forecast · {prediction.cropType}
                    </div>
                    <div className="text-[13px] text-[#4b5d54] mt-0.5">
                      {prediction.region}
                    </div>
                  </div>
                  <span className="rounded-full bg-[#eef2eb] px-2.5 py-1 font-mono text-[11px] font-medium text-[#143a28]">
                    {prediction.latencyMs} ms ·{" "}
                    {prediction.engine === "python-fastapi-sklearn"
                      ? "sklearn"
                      : "TS-ML"}
                  </span>
                </div>

                {/* Dual Model Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                      Random Forest
                    </div>
                    <div className="mt-1.5 font-mono text-3xl font-extrabold text-[#143a28]">
                      {prediction.randomForest.predictedYield}
                      <span className="ml-1 text-[13px] font-medium text-[#4b5d54]">
                        t/ha
                      </span>
                    </div>
                    <div className="mt-1.5 font-mono text-[11px] text-emerald-900/80">
                      95% CI: {prediction.randomForest.confidenceLow} –{" "}
                      {prediction.randomForest.confidenceHigh} t/ha
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#dce4d8] bg-[#f5f7f3] p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4b5d54]">
                      Linear Regression
                    </div>
                    <div className="mt-1.5 font-mono text-3xl font-bold text-[#2a3931]">
                      {prediction.linearRegression.predictedYield}
                      <span className="ml-1 text-[13px] font-medium text-[#6e8077]">
                        t/ha
                      </span>
                    </div>
                    <div className="mt-1.5 font-mono text-[11px] text-[#6e8077]">
                      95% CI: {prediction.linearRegression.confidenceLow} –{" "}
                      {prediction.linearRegression.confidenceHigh} t/ha
                    </div>
                  </div>
                </div>

                {/* Economic Impact */}
                <div className="rounded-xl border border-[#dce4d8] bg-[#fafbf9] p-4 space-y-3">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#143a28]">
                      Estimated Economic Impact (per hectare)
                    </span>
                    <span className="font-mono text-[#6e8077]">
                      @${prediction.economicImpact.pricePerTonUsd}/t
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white border border-[#e6ece3] p-2.5">
                      <div className="text-[10.5px] text-[#6e8077]">Gross Rev.</div>
                      <div className="font-mono text-[15px] font-bold text-[#143a28]">
                        ${prediction.economicImpact.grossRevenuePerHa.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white border border-[#e6ece3] p-2.5">
                      <div className="text-[10.5px] text-[#6e8077]">Est. Net</div>
                      <div className="font-mono text-[15px] font-bold text-[#16a34a]">
                        ${prediction.economicImpact.estimatedNetProfitUsd.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5">
                      <div className="text-[10.5px] text-amber-800">AI +7.6% Lift</div>
                      <div className="font-mono text-[15px] font-bold text-[#b45309]">
                        +${prediction.economicImpact.aiOptimizationPotentialUsd.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-[#4b5d54]">
                    <span>vs. Regional Sample Avg</span>
                    <span
                      className={`font-mono font-semibold inline-flex items-center gap-0.5 ${
                        prediction.economicImpact.deltaVsRegionalAvgPct >= 0
                          ? "text-[#16a34a]"
                          : "text-rose-600"
                      }`}
                    >
                      {prediction.economicImpact.deltaVsRegionalAvgPct >= 0 ? "+" : ""}
                      {prediction.economicImpact.deltaVsRegionalAvgPct}% (
                      {prediction.economicImpact.deltaVsRegionalAvgUsd >= 0 ? "+" : ""}$
                      {prediction.economicImpact.deltaVsRegionalAvgUsd}/ha)
                    </span>
                  </div>
                </div>

                {/* Top Feature Drivers */}
                <div className="space-y-2.5">
                  <div className="text-[12.5px] font-bold text-[#143a28]">
                    Top Feature Drivers
                  </div>
                  {prediction.topDrivers.slice(0, 5).map((d) => (
                    <div key={d.feature} className="space-y-1">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-medium text-[#2a3931]">
                          {d.label}{" "}
                          <span className="font-mono text-[#6e8077]">
                            ({d.value} {d.unit})
                          </span>
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            d.impact === "positive"
                              ? "text-[#16a34a]"
                              : "text-[#d97706]"
                          }`}
                        >
                          {Math.round(d.importance * 100)}% weight
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#eef2eb] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            d.impact === "positive"
                              ? "bg-[#143a28]"
                              : "bg-[#d97706]"
                          }`}
                          style={{
                            width: `${Math.min(100, Math.max(8, d.importance * 320))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Explain CTA */}
                <button
                  type="button"
                  onClick={onOpenExplain}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-[13.5px] font-semibold text-[#1b1404] hover:bg-amber-400 transition-colors"
                >
                  <Sparkles className="h-4 w-4" />
                  Explain This Prediction with Groq AI
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* SCENARIO COMPARISON MODE */}
      {subMode === "compare" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Baseline A Summary */}
            <div className="rounded-2xl bg-white border border-[#dce4d8] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-[#143a28]">
                  Scenario A · Baseline
                </h2>
                <span className="font-mono text-[11px] rounded-full bg-[#eef2eb] px-2.5 py-0.5 text-[#4b5d54]">
                  From Single Field tab
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[12px]">
                <div className="rounded-lg bg-[#f5f7f3] p-2.5">
                  <div className="text-[#6e8077]">Temp / Rain</div>
                  <div className="font-mono font-semibold text-[#143a28]">
                    {input.temperature}°C / {input.rainfall}mm
                  </div>
                </div>
                <div className="rounded-lg bg-[#f5f7f3] p-2.5">
                  <div className="text-[#6e8077]">Moisture / pH</div>
                  <div className="font-mono font-semibold text-[#143a28]">
                    {input.soilMoisture}% / {input.soilPh}
                  </div>
                </div>
                <div className="rounded-lg bg-[#f5f7f3] p-2.5">
                  <div className="text-[#6e8077]">N-P-K</div>
                  <div className="font-mono font-semibold text-[#143a28]">
                    {input.nitrogen}-{input.phosphorus}-{input.potassium}
                  </div>
                </div>
              </div>
              <div className="text-[13px] text-[#4b5d54]">
                Predicted RF Yield:{" "}
                <strong className="font-mono text-[#143a28]">
                  {prediction?.randomForest.predictedYield ?? "—"} t/ha
                </strong>
              </div>
            </div>

            {/* Adjusted B Controls */}
            <div className="rounded-2xl bg-white border border-emerald-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-[#143a28]">
                  Scenario B · Adjusted Practice
                </h2>
                <button
                  type="button"
                  disabled={comparing}
                  onClick={handleRunComparison}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#143a28] px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-60"
                >
                  <GitCompare className="h-3.5 w-3.5" />
                  {comparing ? "Comparing..." : "Compare Scenarios"}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[12px]">
                {(
                  [
                    ["soilMoisture", "Moisture %", 10, 80, 1],
                    ["phosphorus", "Phosphorus", 5, 120, 1],
                    ["nitrogen", "Nitrogen", 10, 220, 1],
                    ["fertilizer", "Fertilizer", 20, 300, 5],
                    ["pesticide", "Pesticide", 0, 65, 1],
                    ["soilPh", "Soil pH", 4.5, 9.0, 0.1],
                  ] as const
                ).map(([key, label, min, max, step]) => (
                  <label key={key} className="space-y-1">
                    <span className="text-[#4b5d54] font-medium">{label}</span>
                    <input
                      type="number"
                      min={min}
                      max={max}
                      step={step}
                      value={scenarioB[key]}
                      onChange={(e) =>
                        setScenarioB({
                          ...scenarioB,
                          cropType: input.cropType,
                          region: input.region,
                          [key]: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-[#dce4d8] bg-[#fafbf9] px-2.5 py-1.5 font-mono text-[12.5px] text-[#143a28]"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          {scenarioBResult && prediction && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-2xl bg-white border border-[#dce4d8] p-5">
                <h3 className="text-[14.5px] font-bold text-[#143a28] mb-3">
                  Model-by-Model Comparison (t/ha)
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={compareChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e6ece3" vertical={false} />
                      <XAxis dataKey="model" tick={{ fontSize: 12, fill: "#16211c" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#4b5d54" }} />
                      <Tooltip
                        formatter={(v: number) => [`${v} t/ha`]}
                        contentStyle={{ borderRadius: "10px", borderColor: "#dce4d8" }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="Baseline" fill="#94a398" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Adjusted" fill="#16a34a" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-[#143a28] text-white p-6 flex flex-col justify-between space-y-4">
                <div>
                  <div className="text-[11.5px] uppercase tracking-wider text-emerald-200">
                    Random Forest Scenario Delta
                  </div>
                  <div className="mt-2 font-mono text-4xl font-extrabold">
                    {scenarioBResult.randomForest.predictedYield -
                      prediction.randomForest.predictedYield >=
                    0
                      ? "+"
                      : ""}
                    {(
                      scenarioBResult.randomForest.predictedYield -
                      prediction.randomForest.predictedYield
                    ).toFixed(2)}{" "}
                    <span className="text-[16px] font-medium text-emerald-200">
                      t/ha
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] text-emerald-100/85">
                    Revenue shift:{" "}
                    <span className="font-mono font-semibold text-amber-300">
                      {scenarioBResult.economicImpact.grossRevenuePerHa -
                        prediction.economicImpact.grossRevenuePerHa >=
                      0
                        ? "+"
                        : ""}
                      $
                      {(
                        scenarioBResult.economicImpact.grossRevenuePerHa -
                        prediction.economicImpact.grossRevenuePerHa
                      ).toLocaleString()}
                      /ha
                    </span>
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5 text-[12px] text-emerald-100">
                  Net profit change after input cost adjustment:{" "}
                  <strong className="font-mono text-white">
                    {scenarioBResult.economicImpact.estimatedNetProfitUsd -
                      prediction.economicImpact.estimatedNetProfitUsd >=
                    0
                      ? "+"
                      : ""}
                    $
                    {(
                      scenarioBResult.economicImpact.estimatedNetProfitUsd -
                      prediction.economicImpact.estimatedNetProfitUsd
                    ).toLocaleString()}
                    /ha
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BATCH CSV MODE */}
      {subMode === "batch" && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-dashed border-[#143a28]/35 p-7 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef2eb] text-[#143a28]">
              <Upload className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-[#143a28]">
                Upload Field Telemetry CSV (up to 200 rows)
              </h2>
              <p className="mt-1 text-[13px] text-[#4b5d54]">
                Accepts columns matching the dissertation schema:{" "}
                <code className="font-mono text-[12px] bg-[#eef2eb] px-1.5 py-0.5 rounded">
                  Temp, Rainfall, Humidity, Sunshine_Hrs, Soil_pH, Organic_Mat, Nitrogen, Phosphorus, Potassium, Soil_Moist, Fertilizer, Pesticide, Crop_Type, Region
                </code>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#143a28] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1c4e36]">
                <Upload className="h-4 w-4" />
                {batchLoading ? "Scoring CSV..." : "Choose CSV File"}
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleCsvUpload(f);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce4d8] bg-white px-4 py-2 text-[13px] font-medium text-[#37473f] hover:border-[#143a28]/40"
              >
                <Download className="h-4 w-4" />
                Download Template CSV
              </button>
            </div>

            {batchError && (
              <div className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[12.5px] text-rose-800">
                {batchError}
              </div>
            )}
            {batchWarnings.length > 0 && (
              <div className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[12px] text-amber-900 text-left">
                {batchWarnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}
          </div>

          {batchSummary && (
            <div className="rounded-2xl bg-white border border-[#dce4d8] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce4d8] px-5 py-4 bg-[#f5f7f3]">
                <div className="flex flex-wrap gap-6 text-[13px]">
                  <div>
                    <span className="text-[#6e8077]">Rows Scored:</span>{" "}
                    <strong className="font-mono text-[#143a28]">
                      {batchSummary.count}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#6e8077]">Avg RF Yield:</span>{" "}
                    <strong className="font-mono text-[#143a28]">
                      {batchSummary.avgYield} t/ha
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#6e8077]">Total Est. Revenue:</span>{" "}
                    <strong className="font-mono text-[#16a34a]">
                      ${batchSummary.totalEstimatedRevenueUsd.toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#6e8077]">Latency:</span>{" "}
                    <strong className="font-mono text-[#143a28]">
                      {batchSummary.latencyMs} ms
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={downloadBatchResults}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#143a28] px-3 py-1.5 text-[12px] font-medium text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Results CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="bg-[#fafbf9] text-[#6e8077] uppercase text-[10.5px] tracking-wider border-b border-[#dce4d8]">
                    <tr>
                      <th className="px-4 py-2.5">#</th>
                      <th className="px-4 py-2.5">Crop</th>
                      <th className="px-4 py-2.5">Region</th>
                      <th className="px-4 py-2.5">Temp</th>
                      <th className="px-4 py-2.5">Rain</th>
                      <th className="px-4 py-2.5">pH</th>
                      <th className="px-4 py-2.5">LR (t/ha)</th>
                      <th className="px-4 py-2.5">RF (t/ha)</th>
                      <th className="px-4 py-2.5">95% CI</th>
                      <th className="px-4 py-2.5 text-right">Est. Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2eb]">
                    {batchRows.map((row) => (
                      <tr key={row.rowIndex} className="hover:bg-[#f8faf7]">
                        <td className="px-4 py-2.5 font-mono text-[#6e8077]">
                          {row.rowIndex}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#143a28]">
                          {row.cropType}
                        </td>
                        <td className="px-4 py-2.5 text-[#4b5d54]">
                          {row.region}
                        </td>
                        <td className="px-4 py-2.5 font-mono">
                          {row.temperature}°C
                        </td>
                        <td className="px-4 py-2.5 font-mono">
                          {row.rainfall}mm
                        </td>
                        <td className="px-4 py-2.5 font-mono">{row.soilPh}</td>
                        <td className="px-4 py-2.5 font-mono text-[#4b5d54]">
                          {row.lrYield}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#16a34a]">
                          {row.rfYield}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11.5px] text-[#6e8077]">
                          {row.confidenceLow}–{row.confidenceHigh}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-right text-[#143a28]">
                          ${row.grossRevenuePerHa.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
