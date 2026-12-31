"use client";

import { useCallback, useEffect, useState } from "react";
import { DataAnalytics } from "@/components/DataAnalytics";
import { ExplainDrawer } from "@/components/ExplainDrawer";
import { GroqCopilot } from "@/components/GroqCopilot";
import { Navbar } from "@/components/Navbar";
import { OverviewDashboard } from "@/components/OverviewDashboard";
import { PredictionStudio } from "@/components/PredictionStudio";
import { ProjectDocs } from "@/components/ProjectDocs";
import { DEFAULT_CROP_INPUT, DEFAULT_GROQ_MODEL } from "@/lib/constants";
import type {
  AnalyticsResponse,
  AppTab,
  CropInput,
  PredictionResult,
} from "@/lib/types";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<AppTab>("overview");
  const [input, setInput] = useState<CropInput>(DEFAULT_CROP_INPUT);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [predictLoading, setPredictLoading] = useState(false);
  const [predictError, setPredictError] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  const [groqConfigured, setGroqConfigured] = useState<boolean | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_GROQ_MODEL);
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [explainOpen, setExplainOpen] = useState<boolean>(false);

  const runPrediction = useCallback(
    async (override?: CropInput): Promise<PredictionResult | null> => {
      const target = override ?? input;
      setPredictLoading(true);
      setPredictError(null);
      try {
        const res = await fetch("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "single", input: target }),
        });
        const data = await res.json();
        if (!res.ok) {
          setPredictError(data.error ?? "Prediction request failed.");
          return null;
        }
        setPrediction(data as PredictionResult);
        return data as PredictionResult;
      } catch (err) {
        setPredictError(
          err instanceof Error ? err.message : "Network error calling /api/predict."
        );
        return null;
      } finally {
        setPredictLoading(false);
      }
    },
    [input]
  );

  // Initial bootstrap: load analytics, default prediction, and Groq config status (no secrets exposed)
  useEffect(() => {
    let active = true;

    fetch("/api/analytics")
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: AnalyticsResponse) => {
        if (active) setAnalytics(data);
      })
      .catch((err) => {
        if (active) {
          setAnalyticsError(err instanceof Error ? err.message : "Failed to load analytics");
        }
      })
      .finally(() => {
        if (active) setAnalyticsLoading(false);
      });

    fetch("/api/groq")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) {
          setGroqConfigured(Boolean(data.configured));
          if (typeof data.defaultModel === "string") {
            setSelectedModel(data.defaultModel);
          }
        }
      })
      .catch(() => {
        if (active) setGroqConfigured(false);
      });

    runPrediction(DEFAULT_CROP_INPUT);

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen flex flex-col topo-grid">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        groqConfigured={groqConfigured}
        groqModel={selectedModel}
      />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === "overview" && (
          <OverviewDashboard
            analytics={analytics}
            latestPrediction={prediction}
            onNavigate={setActiveTab}
            onOpenExplain={() => setExplainOpen(true)}
          />
        )}

        {activeTab === "predict" && (
          <PredictionStudio
            input={input}
            onInputChange={setInput}
            prediction={prediction}
            loading={predictLoading}
            error={predictError}
            onRunPrediction={runPrediction}
            onOpenExplain={() => setExplainOpen(true)}
          />
        )}

        {activeTab === "analytics" && (
          <DataAnalytics
            analytics={analytics}
            loading={analyticsLoading}
            error={analyticsError}
          />
        )}

        {activeTab === "copilot" && (
          <GroqCopilot
            prediction={prediction}
            groqConfigured={groqConfigured}
            selectedModel={selectedModel}
            onModelChange={setSelectedModel}
            offlineMode={offlineMode}
            onToggleOffline={setOfflineMode}
          />
        )}

        {activeTab === "docs" && <ProjectDocs />}
      </main>

      <ExplainDrawer
        open={explainOpen}
        onClose={() => setExplainOpen(false)}
        prediction={prediction}
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
        offlineMode={offlineMode}
        onToggleOffline={setOfflineMode}
      />
    </div>
  );
}
