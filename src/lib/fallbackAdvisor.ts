import { CROP_PROFILES } from "./constants";
import type { CropInput, PredictionResult } from "./types";

/**
 * Deterministic agronomic rule-based advisor used when GROQ_API_KEY is not set,
 * when the user switches to Offline Advisor Mode, or after a 429 quota exhaustion.
 */
export function buildFallbackAdvice(params: {
  question?: string;
  prediction?: PredictionResult | null;
  input?: CropInput | null;
}): string {
  const pred = params.prediction;
  const input = pred?.input ?? params.input;
  const crop = pred?.cropType ?? input?.cropType ?? "Wheat";
  const region = pred?.region ?? input?.region ?? "Indo-Gangetic Plain (UP)";
  const cropProfile = CROP_PROFILES[crop];
  const yieldVal = pred?.randomForest.predictedYield;
  const q = (params.question ?? "").toLowerCase();

  if (!input) {
    return [
      `### Offline Agronomist Advisor (${crop} · ${region})`,
      "Live Groq Cloud LLM mode is currently inactive, so this brief uses deterministic agronomy rules aligned with the AgriYield AI dissertation.",
      "- **Irrigation**: Maintain soil moisture between **34%–46%** during vegetative and grain-filling stages; avoid waterlogging.",
      "- **Soil pH & NPK**: Target **pH 6.2–6.9** for optimal nutrient bioavailability. Balance split Nitrogen (80–120 kg/ha) with adequate Phosphorus (42–65 kg/ha).",
      "- **Pesticide Efficiency**: Apply Integrated Pest Management (IPM) thresholds rather than fixed calendar sprays to preserve margin and soil biota.",
      "- **Tip**: Run a prediction in the **Yield Studio** first, then ask again for tailored field numbers.",
    ].join("\n\n");
  }

  const irrigationAction =
    input.soilMoisture < 32
      ? `**Deficit Alert (${input.soilMoisture}%)**: Schedule light, frequent irrigation (+15–20 mm/week) or drip scheduling to bring moisture into the **36%–44%** band, especially under ${input.temperature}°C conditions.`
      : input.soilMoisture > 48
        ? `**Excess Moisture (${input.soilMoisture}%)**: Pause supplemental irrigation for 5–7 days and verify field drainage to prevent root hypoxia and fungal pressure.`
        : `**Optimal Moisture (${input.soilMoisture}%)**: Maintain current schedule; prioritize early-morning irrigation only if rainfall drops below ${Math.round(input.rainfall * 0.85)} mm/month.`;

  const phAction =
    input.soilPh < 6.0
      ? `Soil pH is **acidic (${input.soilPh})** — consider agricultural lime before the next sowing cycle to unlock Phosphorus availability.`
      : input.soilPh > 7.2
        ? `Soil pH is **alkaline (${input.soilPh})** — incorporate organic compost or gypsum amendments to restore optimal range (${cropProfile.idealPh}).`
        : `Soil pH (**${input.soilPh}**) sits right inside the optimal ${cropProfile.idealPh} window for ${crop}.`;

  const npkAction = [
    input.phosphorus < 40
      ? `Boost **Phosphorus** (currently ${input.phosphorus} kg/ha) toward **48–60 kg/ha** — Phosphorus shows the strongest positive correlation (+0.71 in the dissertation matrix) with yield.`
      : `**Phosphorus** (${input.phosphorus} kg/ha) is well positioned for root vigor and grain set.`,
    input.nitrogen < 70
      ? `Increase **Nitrogen** (${input.nitrogen} kg/ha) via 2–3 split top-dressings to curb volatilization.`
      : `**Nitrogen** (${input.nitrogen} kg/ha) is adequate; split application avoids leaching.`,
    input.fertilizer > 170
      ? `**Over-fertilization Risk**: Total fertilizer (${input.fertilizer} kg/ha) exceeds diminishing-return threshold; trimming 10–15% reduces cost and runoff.`
      : `Total fertilizer (${input.fertilizer} kg/ha) is within balanced range.`,
  ].join(" ");

  const pestAction =
    input.humidity > 72 || input.pesticide < 12
      ? `Elevated humidity (${input.humidity}%) increases fungal blight risk. Scout canopies twice weekly and apply targeted IPM treatments rather than blanket spraying.`
      : input.pesticide > 30
        ? `Current pesticide rate (${input.pesticide} kg/ha) is above the optimal band (14–26 kg/ha). Shift to pheromone traps and threshold-based spot spraying.`
        : `Pesticide application (${input.pesticide} kg/ha) is balanced; keep preventive scouting active during warm, humid spells.`;

  const harvestAction = `For **${crop}** in **${region}** (${cropProfile.season}), monitor grain/produce moisture closely before harvest. Pre-book storage/cold-chain capacity based on the forecast${
    yieldVal ? ` of **${yieldVal} t/ha**` : ""
  } to capture peak post-harvest pricing.`;

  const focusNote = q.includes("irrig")
    ? "*(Focused on Irrigation & Moisture management)*"
    : q.includes("npk") || q.includes("fert")
      ? "*(Focused on Soil pH & NPK Fertilization)*"
      : q.includes("pest")
        ? "*(Focused on Pesticide & IPM Optimization)*"
        : q.includes("harvest") || q.includes("stor")
          ? "*(Focused on Harvest & Storage Planning)*"
          : "";

  const header = `### Agronomist Action Plan · ${crop} (${region})${
    yieldVal
      ? ` — **${yieldVal} t/ha** est. (CI ${pred.randomForest.confidenceLow}–${pred.randomForest.confidenceHigh})`
      : ""
  }`;

  const sections = [
    header,
    focusNote,
    `#### 1. Irrigation & Moisture\n${irrigationAction}`,
    `#### 2. Soil pH & NPK Fertilization\n${phAction} ${npkAction}`,
    `#### 3. Pesticide Optimization (IPM)\n${pestAction}`,
    `#### 4. Harvest & Storage Planning\n${harvestAction}`,
    `> *Generated by the built-in Offline Advisor Mode (no Groq API tokens consumed). Add \`GROQ_API_KEY\` in \`.env.local\` for live Groq Cloud streaming.*`,
  ].filter(Boolean);

  return sections.join("\n\n");
}
