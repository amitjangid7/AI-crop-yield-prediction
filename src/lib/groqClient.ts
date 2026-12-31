import { DEFAULT_GROQ_MODEL, GROQ_MODELS } from "./constants";
import type { CropInput, PredictionResult } from "./types";

export const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";

const ALLOWED_MODEL_IDS = new Set(GROQ_MODELS.map((m) => m.id));

export function resolveGroqModel(requestedModel?: string): string {
  const envModel = process.env.GROQ_MODEL?.trim();
  if (requestedModel && ALLOWED_MODEL_IDS.has(requestedModel)) {
    return requestedModel;
  }
  if (envModel && envModel.length > 0) {
    return envModel;
  }
  return DEFAULT_GROQ_MODEL;
}

export function buildSystemPrompt(): string {
  return [
    "You are AgriYield AI, a concise precision agronomist grounded in 'AI for Crop Yield Prediction using Weather and Soil Data' (Amit, KCC ITM Gr. Noida).",
    "Provide actionable, region-aware advice covering irrigation, NPK fertilization, pesticide/IPM optimization, and harvest/storage planning.",
    "Stay crisp (under ~260 words) to conserve free-tier TPM/RPD quota. Use short markdown headings and bullet points with exact numeric targets.",
    "Never invent fake sensor telemetry; explicitly note any assumptions.",
  ].join(" ");
}

export function buildPredictionContextBlock(
  prediction?: PredictionResult | null,
  input?: CropInput | null
): string {
  const inp = prediction?.input ?? input;
  if (!inp) return "";

  const lines = [
    `Crop=${inp.cropType}; Region=${inp.region}`,
    `Weather: Temp=${inp.temperature}C, Rain=${inp.rainfall}mm, Humidity=${inp.humidity}%, Sun=${inp.sunshineHours}h`,
    `Soil: pH=${inp.soilPh}, OM=${inp.organicMatter}%, Moisture=${inp.soilMoisture}%`,
    `Nutrients/Mgmt: N=${inp.nitrogen}, P=${inp.phosphorus}, K=${inp.potassium}, Fert=${inp.fertilizer}, Pest=${inp.pesticide} (kg/ha)`,
  ];

  if (prediction) {
    const drivers = prediction.topDrivers
      .slice(0, 4)
      .map((d) => `${d.label}=${d.value}${d.unit} (${Math.round(d.importance * 100)}%, ${d.impact})`)
      .join(", ");
    lines.push(
      `Model Output: RF=${prediction.randomForest.predictedYield} t/ha (95% CI ${prediction.randomForest.confidenceLow}-${prediction.randomForest.confidenceHigh}), LR=${prediction.linearRegression.predictedYield} t/ha`
    );
    lines.push(
      `Economics: Gross=$${prediction.economicImpact.grossRevenuePerHa}/ha, AI 7.6% gain=$${prediction.economicImpact.aiOptimizationPotentialUsd}/ha`
    );
    lines.push(`Top Drivers: ${drivers}`);
  }

  return lines.join("\n");
}

export function parseRetryAfterSeconds(headers: Headers): number | null {
  const raw = headers.get("retry-after");
  if (!raw) return null;
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed >= 0) {
    return Math.ceil(parsed);
  }
  const dateMs = Date.parse(raw);
  if (Number.isFinite(dateMs)) {
    return Math.max(1, Math.ceil((dateMs - Date.now()) / 1000));
  }
  return null;
}

export function extractRateLimitSnapshot(headers: Headers) {
  return {
    remainingRequests: headers.get("x-ratelimit-remaining-requests"),
    remainingTokens: headers.get("x-ratelimit-remaining-tokens"),
    resetRequests: headers.get("x-ratelimit-reset-requests"),
    resetTokens: headers.get("x-ratelimit-reset-tokens"),
    retryAfter: parseRetryAfterSeconds(headers),
  };
}
