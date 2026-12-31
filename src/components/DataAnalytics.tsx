"use client";

import { useState } from "react";
import { Download, Info, Layers, Table2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalyticsResponse, CorrelationVariableKey } from "@/lib/types";
import { AnalyticsSkeleton } from "./ui/Skeletons";

function corrColor(val: number): string {
  // Diverging blue (-1) -> crisp white (0) -> botanical crimson/rust (+1) matching dissertation heatmap aesthetics
  const clamped = Math.max(-1, Math.min(1, val));
  if (clamped >= 0) {
    const t = clamped;
    const r = Math.round(255 - t * (255 - 153));
    const g = Math.round(255 - t * (255 - 27));
    const b = Math.round(255 - t * (255 - 27));
    return `rgb(${r}, ${g}, ${b})`;
  }
  const t = Math.abs(clamped);
  const r = Math.round(255 - t * (255 - 30));
  const g = Math.round(255 - t * (255 - 64));
  const b = Math.round(255 - t * (255 - 175));
  return `rgb(${r}, ${g}, ${b})`;
}

const CATEGORY_COLORS: Record<string, string> = {
  Weather: "#0284c7",
  Soil: "#143a28",
  Nutrients: "#16a34a",
  Management: "#d97706",
};

export function DataAnalytics({
  analytics,
  loading,
  error,
}: {
  analytics: AnalyticsResponse | null;
  loading: boolean;
  error: string | null;
}) {
  const [matrixMode, setMatrixMode] = useState<"dissertation" | "live">(
    "dissertation"
  );
  const [hoveredCell, setHoveredCell] = useState<{
    rowVar: CorrelationVariableKey;
    colVar: CorrelationVariableKey;
    value: number;
  } | null>(null);
  const [evalModel, setEvalModel] = useState<"rf" | "lr">("rf");
  const [showSampleTable, setShowSampleTable] = useState(false);

  if (loading && !analytics) return <AnalyticsSkeleton />;

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-[13.5px] text-rose-800">
        Failed to load analytics: {error}
      </div>
    );
  }

  if (!analytics) return null;

  const activeMatrix =
    matrixMode === "dissertation"
      ? analytics.dissertationMatrix
      : analytics.liveDatasetMatrix;

  const importanceData = analytics.featureImportance.map((f) => ({
    ...f,
    shortLabel: f.label.replace(" (N)", "").replace(" (P)", "").replace(" (K)", ""),
    pct: Math.round(f.importance * 1000) / 10,
  }));

  const scatterData = analytics.evaluationPoints.map((pt) => ({
    actual: pt.actual,
    predicted: evalModel === "rf" ? pt.rfPredicted : pt.lrPredicted,
    residual: evalModel === "rf" ? pt.rfResidual : pt.lrResidual,
    crop: pt.cropType,
  }));

  const downloadDatasetCsv = () => {
    const header =
      "Temp,Rainfall,Humidity,Sunshine_Hrs,Soil_pH,Organic_Mat,Nitrogen,Phosphorus,Potassium,Soil_Moist,Fertilizer,Pesticide,Crop_Yield,Crop_Type,Region";
    const lines = analytics.sampleRows.map((r) =>
      [
        r.Temp,
        r.Rainfall,
        r.Humidity,
        r.Sunshine_Hrs,
        r.Soil_pH,
        r.Organic_Mat,
        r.Nitrogen,
        r.Phosphorus,
        r.Potassium,
        r.Soil_Moist,
        r.Fertilizer,
        r.Pesticide,
        r.Crop_Yield,
        r.Crop_Type,
        `"${r.Region}"`,
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agriyield_sample_preview.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#143a28]">
            Data Explorer &amp; Correlation Analytics
          </h1>
          <p className="text-[13.5px] text-[#4b5d54]">
            13-variable correlation heatmap, Random Forest feature importance, and 80/20 train/test split evaluation.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadDatasetCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce4d8] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#143a28] hover:border-[#143a28]/40 self-start"
        >
          <Download className="h-4 w-4" />
          Export Sample Preview CSV
        </button>
      </div>

      {/* Model Comparison KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-emerald-200 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            Random Forest (Live Test)
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#143a28]">
            {analytics.modelComparison.randomForest.explainedVariance}%{" "}
            <span className="text-[12px] font-normal text-[#6e8077]">R² var</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#4b5d54]">
            RMSE {analytics.modelComparison.randomForest.rmse} · MAE{" "}
            {analytics.modelComparison.randomForest.mae} t/ha
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#dce4d8] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6e8077]">
            Linear Regression (Live Test)
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#2a3931]">
            {analytics.modelComparison.linearRegression.explainedVariance}%{" "}
            <span className="text-[12px] font-normal text-[#6e8077]">R² var</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#4b5d54]">
            RMSE {analytics.modelComparison.linearRegression.rmse} · MAE{" "}
            {analytics.modelComparison.linearRegression.mae} t/ha
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#dce4d8] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6e8077]">
            Train / Test Split
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#143a28]">
            {analytics.modelComparison.randomForest.trainSize} /{" "}
            {analytics.modelComparison.randomForest.testSize}
          </div>
          <div className="mt-1 text-[11.5px] text-[#4b5d54]">
            80% train · 20% holdout ({analytics.datasetRowCount} rows)
          </div>
        </div>

        <div className="rounded-2xl bg-[#143a28] text-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
            Dissertation 8-Row Prototype
          </div>
          <div className="mt-2 font-mono text-2xl font-bold">
            {analytics.modelComparison.dissertationPrototype.predictedYield}{" "}
            <span className="text-[12px] font-normal text-emerald-200">t/ha</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-emerald-200/80">
            Temp 27°C · Rain 200mm · pH 6.5 · Moist 34%
          </div>
        </div>
      </div>

      {/* 13x13 Interactive Correlation Matrix Heatmap */}
      <section className="rounded-2xl bg-white border border-[#dce4d8] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold text-[#143a28]">
              Crop Variable Correlation Matrix (13 × 13)
            </h2>
            <p className="text-[12.5px] text-[#6e8077]">
              {matrixMode === "dissertation"
                ? "Exact Pearson correlation matrix transcribed from page 5 of the dissertation PDF."
                : `Computed dynamically on all ${analytics.datasetRowCount} rows of data/agriyield_sample.csv.`}
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-[#dce4d8] bg-[#eef2eb] p-1 self-start">
            <button
              type="button"
              onClick={() => setMatrixMode("dissertation")}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                matrixMode === "dissertation"
                  ? "bg-[#143a28] text-white"
                  : "text-[#4b5d54] hover:text-[#143a28]"
              }`}
            >
              Dissertation Reference (p.5)
            </button>
            <button
              type="button"
              onClick={() => setMatrixMode("live")}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                matrixMode === "live"
                  ? "bg-[#143a28] text-white"
                  : "text-[#4b5d54] hover:text-[#143a28]"
              }`}
            >
              Live Sample Dataset
            </button>
          </div>
        </div>

        {/* Hover Inspector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f5f7f3] border border-[#dce4d8] px-4 py-2 text-[12.5px]">
          <div className="flex items-center gap-2 text-[#37473f]">
            <Info className="h-4 w-4 text-[#143a28] shrink-0" />
            {hoveredCell ? (
              <span>
                Pearson <em>r</em> between{" "}
                <strong className="text-[#143a28]">
                  {analytics.variableLabels[hoveredCell.rowVar]}
                </strong>{" "}
                and{" "}
                <strong className="text-[#143a28]">
                  {analytics.variableLabels[hoveredCell.colVar]}
                </strong>
                :{" "}
                <strong className="font-mono text-[#143a28]">
                  {hoveredCell.value > 0 ? `+${hoveredCell.value.toFixed(2)}` : hoveredCell.value.toFixed(2)}
                </strong>
              </span>
            ) : (
              <span>Hover any cell in the heatmap to inspect exact pairwise correlation values.</span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#4b5d54]">
            <span>-1.0</span>
            <div
              className="h-2.5 w-28 rounded-full border border-[#dce4d8]"
              style={{
                background:
                  "linear-gradient(to right, rgb(30,64,175), rgb(255,255,255), rgb(153,27,27))",
              }}
            />
            <span>+1.0</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[780px]">
            {/* Top Axis */}
            <div className="grid" style={{ gridTemplateColumns: "110px repeat(13, minmax(48px, 1fr))" }}>
              <div />
              {analytics.variables.map((colVar) => (
                <div
                  key={colVar}
                  className="px-0.5 pb-2 text-center text-[10px] font-semibold text-[#4b5d54] truncate"
                  title={analytics.variableLabels[colVar]}
                >
                  {colVar.replace("_Hrs", "").replace("_Mat", "").replace("_Moist", "")}
                </div>
              ))}
            </div>

            {/* Heatmap Rows */}
            <div className="space-y-0.5">
              {analytics.variables.map((rowVar, rIdx) => (
                <div
                  key={rowVar}
                  className="grid items-center gap-0.5"
                  style={{ gridTemplateColumns: "110px repeat(13, minmax(48px, 1fr))" }}
                >
                  <div className="pr-2 text-right text-[11px] font-semibold text-[#2a3931] truncate">
                    {rowVar}
                  </div>
                  {analytics.variables.map((colVar, cIdx) => {
                    const value = activeMatrix[rIdx]?.[cIdx] ?? 0;
                    const textLight = Math.abs(value) >= 0.48;
                    const isActive =
                      hoveredCell?.rowVar === rowVar && hoveredCell?.colVar === colVar;
                    return (
                      <button
                        key={colVar}
                        type="button"
                        onMouseEnter={() => setHoveredCell({ rowVar, colVar, value })}
                        onFocus={() => setHoveredCell({ rowVar, colVar, value })}
                        className={`h-8 rounded-xs font-mono text-[10.5px] font-medium transition-transform ${
                          isActive ? "ring-2 ring-[#143a28] z-10 scale-105" : ""
                        }`}
                        style={{
                          backgroundColor: corrColor(value),
                          color: textLight ? "#ffffff" : "#1f2937",
                        }}
                        aria-label={`${rowVar} vs ${colVar}: ${value}`}
                      >
                        {value === 1 ? "1" : value.toFixed(2)}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Feature Importance & Actual vs Predicted */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-2xl bg-white border border-[#dce4d8] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[16px] font-bold text-[#143a28]">
                Feature Importance Ranking
              </h2>
              <p className="text-[12.5px] text-[#6e8077]">
                Normalized variance reduction across 48 Random Forest trees
              </p>
            </div>
            <Layers className="h-4 w-4 text-[#6e8077]" />
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={importanceData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e6ece3" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 11, fill: "#4b5d54" }} />
                <YAxis
                  dataKey="shortLabel"
                  type="category"
                  width={106}
                  tick={{ fontSize: 11.5, fill: "#16211c" }}
                />
                <Tooltip
                  formatter={(v: number) => [`${v}%`, "Importance"]}
                  contentStyle={{ borderRadius: "10px", borderColor: "#dce4d8", fontSize: "12px" }}
                />
                <Bar dataKey="pct" radius={[0, 6, 6, 0]}>
                  {importanceData.map((entry) => (
                    <Cell
                      key={entry.feature}
                      fill={CATEGORY_COLORS[entry.category] ?? "#143a28"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[11.5px] text-[#4b5d54]">
            {Object.entries(CATEGORY_COLORS).map(([cat, color]) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                {cat}
              </span>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 rounded-2xl bg-white border border-[#dce4d8] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[16px] font-bold text-[#143a28]">
                Train/Test Split Evaluation
              </h2>
              <p className="text-[12.5px] text-[#6e8077]">
                Holdout set Actual vs. Predicted yield (tons/hectare)
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#dce4d8] bg-[#eef2eb] p-0.5 text-[11.5px]">
              <button
                type="button"
                onClick={() => setEvalModel("rf")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  evalModel === "rf" ? "bg-[#143a28] text-white" : "text-[#4b5d54]"
                }`}
              >
                Random Forest
              </button>
              <button
                type="button"
                onClick={() => setEvalModel("lr")}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  evalModel === "lr" ? "bg-[#143a28] text-white" : "text-[#4b5d54]"
                }`}
              >
                Linear Reg.
              </button>
            </div>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 16, bottom: 16, left: -8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6ece3" />
                <XAxis
                  type="number"
                  dataKey="actual"
                  name="Actual"
                  domain={[1.5, 5.5]}
                  tick={{ fontSize: 11, fill: "#4b5d54" }}
                  label={{
                    value: "Actual Yield (t/ha)",
                    position: "insideBottom",
                    offset: -8,
                    fontSize: 11,
                    fill: "#4b5d54",
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="predicted"
                  name="Predicted"
                  domain={[1.5, 5.5]}
                  tick={{ fontSize: 11, fill: "#4b5d54" }}
                  label={{
                    value: "Predicted (t/ha)",
                    angle: -90,
                    position: "insideLeft",
                    offset: 16,
                    fontSize: 11,
                    fill: "#4b5d54",
                  }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  contentStyle={{ borderRadius: "10px", borderColor: "#dce4d8", fontSize: "12px" }}
                />
                <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: "11px" }} />
                <ReferenceLine
                  segment={[
                    { x: 1.5, y: 1.5 },
                    { x: 5.5, y: 5.5 },
                  ]}
                  stroke="#d97706"
                  strokeDasharray="4 4"
                />
                <Scatter
                  name={evalModel === "rf" ? "Random Forest (Test)" : "Linear Reg. (Test)"}
                  data={scatterData}
                  fill={evalModel === "rf" ? "#16a34a" : "#0284c7"}
                  fillOpacity={0.78}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Expandable Sample Dataset Browser */}
      <section className="rounded-2xl bg-white border border-[#dce4d8] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSampleTable((v) => !v)}
          className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-[#fafbf9] transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Table2 className="h-4 w-4 text-[#143a28]" />
            <span className="text-[14.5px] font-bold text-[#143a28]">
              Sample Dataset Browser (First 60 of {analytics.datasetRowCount} records)
            </span>
          </div>
          <span className="text-[12px] font-semibold text-[#16a34a]">
            {showSampleTable ? "Hide table" : "Show table"}
          </span>
        </button>

        {showSampleTable && (
          <div className="overflow-x-auto border-t border-[#dce4d8]">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-[#f5f7f3] text-[#6e8077] uppercase text-[10px] tracking-wider">
                <tr>
                  {["Crop", "Region", "Temp", "Rain", "Hum", "Sun", "pH", "OM", "N", "P", "K", "Moist", "Fert", "Pest", "Yield"].map(
                    (h) => (
                      <th key={h} className="px-3 py-2 whitespace-nowrap">
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2eb] font-mono">
                {analytics.sampleRows.map((r, i) => (
                  <tr key={i} className="hover:bg-[#fafbf9]">
                    <td className="px-3 py-1.5 font-sans font-medium text-[#143a28]">{r.Crop_Type}</td>
                    <td className="px-3 py-1.5 font-sans text-[#4b5d54] whitespace-nowrap">{r.Region}</td>
                    <td className="px-3 py-1.5">{r.Temp}</td>
                    <td className="px-3 py-1.5">{r.Rainfall}</td>
                    <td className="px-3 py-1.5">{r.Humidity}</td>
                    <td className="px-3 py-1.5">{r.Sunshine_Hrs}</td>
                    <td className="px-3 py-1.5">{r.Soil_pH}</td>
                    <td className="px-3 py-1.5">{r.Organic_Mat}</td>
                    <td className="px-3 py-1.5">{r.Nitrogen}</td>
                    <td className="px-3 py-1.5">{r.Phosphorus}</td>
                    <td className="px-3 py-1.5">{r.Potassium}</td>
                    <td className="px-3 py-1.5">{r.Soil_Moist}</td>
                    <td className="px-3 py-1.5">{r.Fertilizer}</td>
                    <td className="px-3 py-1.5">{r.Pesticide}</td>
                    <td className="px-3 py-1.5 font-semibold text-[#16a34a]">{r.Crop_Yield}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
