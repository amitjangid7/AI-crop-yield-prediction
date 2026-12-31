import type {
  CorrelationVariableKey,
  CropInput,
  CropType,
  GroqModelOption,
  NumericFeatureKey,
  RegionName,
} from "./types";

export const DISSERTATION_META = {
  appName: "AgriYield AI",
  title: "AI for Crop Yield Prediction using Weather and Soil Data",
  author: "Amit",
  degree: "B.Tech CSE (AI & ML)",
  institution: "KCC Institute of Technology and Management, Gr. Noida",
  rollNo: "2404921530035",
  contact: "AMITJANGID.CSE@GMAIL.COM",
  submissionDate: "11/08/2025",
  location: "Gr. Noida, UP",
  partners: [
    "NEMI",
    "Drishti CPS Foundation",
    "IIT Indore",
    "Innovation Hub Uttar Pradesh",
  ],
  headlineMetrics: {
    explainedVariancePct: 75.6,
    inferenceLabel: "< 15 ms",
    inferenceSubtitle: "Sub-second real-time predictions",
    yieldImprovementPct: 7.6,
    economicValueUsdPerHa: 620,
    featureCount: 12,
  },
};

export const CORRELATION_VARIABLES: CorrelationVariableKey[] = [
  "Temp",
  "Rainfall",
  "Humidity",
  "Sunshine_Hrs",
  "Soil_pH",
  "Organic_Mat",
  "Nitrogen",
  "Phosphorus",
  "Potassium",
  "Soil_Moist",
  "Fertilizer",
  "Pesticide",
  "Crop_Yield",
];

export const NUMERIC_FEATURES: NumericFeatureKey[] = [
  "Temp",
  "Rainfall",
  "Humidity",
  "Sunshine_Hrs",
  "Soil_pH",
  "Organic_Mat",
  "Nitrogen",
  "Phosphorus",
  "Potassium",
  "Soil_Moist",
  "Fertilizer",
  "Pesticide",
];

export const VARIABLE_LABELS: Record<CorrelationVariableKey, string> = {
  Temp: "Temperature",
  Rainfall: "Rainfall",
  Humidity: "Humidity",
  Sunshine_Hrs: "Sunshine Hrs",
  Soil_pH: "Soil pH",
  Organic_Mat: "Organic Matter",
  Nitrogen: "Nitrogen (N)",
  Phosphorus: "Phosphorus (P)",
  Potassium: "Potassium (K)",
  Soil_Moist: "Soil Moisture",
  Fertilizer: "Fertilizer",
  Pesticide: "Pesticide",
  Crop_Yield: "Crop Yield",
};

export const FEATURE_META: Record<
  NumericFeatureKey,
  {
    label: string;
    unit: string;
    category: "Weather" | "Soil" | "Nutrients" | "Management";
    optimalMin: number;
    optimalMax: number;
    min: number;
    max: number;
    step: number;
    inputKey: keyof CropInput;
  }
> = {
  Temp: {
    label: "Temperature",
    unit: "°C",
    category: "Weather",
    optimalMin: 21,
    optimalMax: 27,
    min: 10,
    max: 45,
    step: 0.5,
    inputKey: "temperature",
  },
  Rainfall: {
    label: "Rainfall",
    unit: "mm",
    category: "Weather",
    optimalMin: 170,
    optimalMax: 230,
    min: 20,
    max: 400,
    step: 5,
    inputKey: "rainfall",
  },
  Humidity: {
    label: "Humidity",
    unit: "%",
    category: "Weather",
    optimalMin: 50,
    optimalMax: 72,
    min: 15,
    max: 98,
    step: 1,
    inputKey: "humidity",
  },
  Sunshine_Hrs: {
    label: "Sunshine Hours",
    unit: "hrs/day",
    category: "Weather",
    optimalMin: 6.5,
    optimalMax: 9.0,
    min: 1,
    max: 14,
    step: 0.2,
    inputKey: "sunshineHours",
  },
  Soil_pH: {
    label: "Soil pH",
    unit: "pH",
    category: "Soil",
    optimalMin: 6.2,
    optimalMax: 6.9,
    min: 4.5,
    max: 9.0,
    step: 0.1,
    inputKey: "soilPh",
  },
  Organic_Mat: {
    label: "Organic Matter",
    unit: "%",
    category: "Soil",
    optimalMin: 2.5,
    optimalMax: 4.5,
    min: 0.5,
    max: 8.0,
    step: 0.1,
    inputKey: "organicMatter",
  },
  Soil_Moist: {
    label: "Soil Moisture",
    unit: "%",
    category: "Soil",
    optimalMin: 34,
    optimalMax: 46,
    min: 10,
    max: 80,
    step: 1,
    inputKey: "soilMoisture",
  },
  Nitrogen: {
    label: "Nitrogen (N)",
    unit: "kg/ha",
    category: "Nutrients",
    optimalMin: 75,
    optimalMax: 120,
    min: 10,
    max: 220,
    step: 1,
    inputKey: "nitrogen",
  },
  Phosphorus: {
    label: "Phosphorus (P)",
    unit: "kg/ha",
    category: "Nutrients",
    optimalMin: 42,
    optimalMax: 68,
    min: 5,
    max: 120,
    step: 1,
    inputKey: "phosphorus",
  },
  Potassium: {
    label: "Potassium (K)",
    unit: "kg/ha",
    category: "Nutrients",
    optimalMin: 48,
    optimalMax: 85,
    min: 10,
    max: 200,
    step: 1,
    inputKey: "potassium",
  },
  Fertilizer: {
    label: "Fertilizer",
    unit: "kg/ha",
    category: "Management",
    optimalMin: 110,
    optimalMax: 155,
    min: 20,
    max: 300,
    step: 5,
    inputKey: "fertilizer",
  },
  Pesticide: {
    label: "Pesticide",
    unit: "kg/ha",
    category: "Management",
    optimalMin: 14,
    optimalMax: 26,
    min: 0,
    max: 65,
    step: 1,
    inputKey: "pesticide",
  },
};

/**
 * Exact 13×13 correlation matrix extracted from page 5 of the dissertation PDF.
 * Order matches CORRELATION_VARIABLES:
 * [Temp, Rainfall, Humidity, Sunshine_Hrs, Soil_pH, Organic_Mat, Nitrogen,
 *  Phosphorus, Potassium, Soil_Moist, Fertilizer, Pesticide, Crop_Yield]
 */
export const DISSERTATION_REFERENCE_MATRIX: number[][] = [
  [1.0, -0.22, 0.11, 0.09, 0.21, 0.83, -0.73, -0.16, -0.13, -0.09, 0.96, 0.4, -0.79],
  [-0.22, 1.0, -0.85, -0.15, 0.43, -0.23, 0.82, -0.92, 0.37, -0.64, -0.4, -0.77, -0.41],
  [0.11, -0.85, 1.0, 0.28, -0.82, 0.22, -0.8, 0.86, -0.63, 0.54, 0.16, 0.48, 0.39],
  [0.09, -0.15, 0.28, 1.0, -0.16, -0.36, -0.18, 0.14, 0.4, -0.62, 0.1, -0.44, -0.14],
  [0.21, 0.43, -0.82, -0.16, 1.0, -0.08, 0.08, -0.58, 0.76, -0.42, 0.28, -0.08, -0.41],
  [0.83, -0.23, 0.22, -0.36, -0.08, 1.0, -0.59, -0.07, -0.6, 0.34, 0.74, 0.58, -0.56],
  [-0.73, 0.82, -0.8, -0.18, 0.08, -0.59, 1.0, -0.54, 0.22, -0.36, -0.85, -0.77, 0.17],
  [-0.16, -0.92, 0.86, 0.14, -0.58, -0.07, -0.54, 1.0, -0.37, 0.68, 0.01, 0.6, 0.71],
  [-0.13, 0.37, -0.63, 0.4, 0.76, -0.6, 0.22, -0.37, 1.0, -0.7, -0.03, -0.46, -0.16],
  [-0.09, -0.64, 0.54, -0.62, -0.42, 0.34, -0.36, 0.68, -0.7, 1.0, 0.02, 0.83, 0.58],
  [0.96, -0.4, 0.16, 0.1, 0.28, 0.74, -0.85, 0.01, -0.03, 0.02, 1.0, 0.55, -0.63],
  [0.4, -0.77, 0.48, -0.44, -0.08, 0.58, -0.77, 0.6, -0.46, 0.83, 0.55, 1.0, 0.2],
  [-0.79, -0.41, 0.39, -0.14, -0.41, -0.56, 0.17, 0.71, -0.16, 0.58, -0.63, 0.2, 1.0],
];

export const CROP_PROFILES: Record<
  CropType,
  {
    multiplier: number;
    pricePerTonUsd: number;
    idealPh: string;
    idealTemp: string;
    season: string;
    baseInputCostUsd: number;
  }
> = {
  Wheat: {
    multiplier: 1.0,
    pricePerTonUsd: 285,
    idealPh: "6.0–7.0",
    idealTemp: "18–25°C",
    season: "Rabi (Nov–Apr)",
    baseInputCostUsd: 380,
  },
  Rice: {
    multiplier: 1.12,
    pricePerTonUsd: 360,
    idealPh: "5.5–6.8",
    idealTemp: "22–32°C",
    season: "Kharif (Jun–Nov)",
    baseInputCostUsd: 460,
  },
  Maize: {
    multiplier: 1.24,
    pricePerTonUsd: 230,
    idealPh: "5.8–7.0",
    idealTemp: "21–30°C",
    season: "Kharif / Spring",
    baseInputCostUsd: 350,
  },
  Soybean: {
    multiplier: 0.78,
    pricePerTonUsd: 480,
    idealPh: "6.0–6.8",
    idealTemp: "20–30°C",
    season: "Kharif (Jun–Oct)",
    baseInputCostUsd: 310,
  },
  Cotton: {
    multiplier: 0.65,
    pricePerTonUsd: 690,
    idealPh: "6.0–7.5",
    idealTemp: "21–35°C",
    season: "Kharif (Apr–Nov)",
    baseInputCostUsd: 490,
  },
  Sugarcane: {
    multiplier: 1.85,
    pricePerTonUsd: 140,
    idealPh: "6.0–7.5",
    idealTemp: "24–34°C",
    season: "Annual (10–14 mo)",
    baseInputCostUsd: 590,
  },
};

export const REGIONS: Array<{
  name: RegionName;
  climateZone: string;
  soilType: string;
  yieldFactor: number;
}> = [
  {
    name: "Indo-Gangetic Plain (UP)",
    climateZone: "Subtropical alluvial",
    soilType: "Loam / Silt-loam",
    yieldFactor: 1.03,
  },
  {
    name: "Punjab Wheat Belt",
    climateZone: "Semi-arid irrigated",
    soilType: "Deep alluvial loam",
    yieldFactor: 1.08,
  },
  {
    name: "Deccan Plateau (MH)",
    climateZone: "Semi-arid tropical",
    soilType: "Black cotton (Vertisol)",
    yieldFactor: 0.94,
  },
  {
    name: "Eastern Delta (WB)",
    climateZone: "Humid subtropical",
    soilType: "Rich deltaic clay-loam",
    yieldFactor: 1.04,
  },
  {
    name: "Central Highlands (MP)",
    climateZone: "Sub-humid central",
    soilType: "Medium black / red loam",
    yieldFactor: 0.98,
  },
  {
    name: "Southern Cauvery Basin",
    climateZone: "Tropical monsoon",
    soilType: "Alluvial & red sandy loam",
    yieldFactor: 1.02,
  },
];

export const DEFAULT_CROP_INPUT: CropInput = {
  temperature: 27,
  rainfall: 200,
  humidity: 64,
  sunshineHours: 7.4,
  soilPh: 6.5,
  organicMatter: 3.2,
  soilMoisture: 34,
  nitrogen: 88,
  phosphorus: 50,
  potassium: 62,
  fertilizer: 130,
  pesticide: 20,
  cropType: "Wheat",
  region: "Indo-Gangetic Plain (UP)",
};

export const DISSERTATION_PROTOTYPE_ROWS = [
  { Temperature: 25, Rainfall: 200, Soil_pH: 6.5, Soil_Moisture: 35, Yield: 3.2 },
  { Temperature: 28, Rainfall: 180, Soil_pH: 6.8, Soil_Moisture: 40, Yield: 3.5 },
  { Temperature: 23, Rainfall: 220, Soil_pH: 6.2, Soil_Moisture: 32, Yield: 3.0 },
  { Temperature: 30, Rainfall: 150, Soil_pH: 7.0, Soil_Moisture: 28, Yield: 2.8 },
  { Temperature: 27, Rainfall: 210, Soil_pH: 6.4, Soil_Moisture: 36, Yield: 3.4 },
  { Temperature: 26, Rainfall: 205, Soil_pH: 6.6, Soil_Moisture: 37, Yield: 3.3 },
  { Temperature: 29, Rainfall: 190, Soil_pH: 6.7, Soil_Moisture: 33, Yield: 3.1 },
  { Temperature: 31, Rainfall: 170, Soil_pH: 6.3, Soil_Moisture: 30, Yield: 2.9 },
];

export const GROQ_MODELS: GroqModelOption[] = [
  {
    id: "openai/gpt-oss-120b",
    label: "GPT-OSS 120B",
    tier: "Free Tier Primary",
    rpm: 10,
    rpd: 100,
    tpm: 8000,
    description: "Flagship open-weight reasoning model on Groq LPUs for crisp agronomic synthesis.",
  },
  {
    id: "qwen/qwen3.8-27b",
    label: "Qwen 3.8 27B",
    tier: "Free Tier Fast",
    rpm: 10,
    rpd: 100,
    tpm: 8000,
    description: "Fast, multilingual advisor ideal for region-aware Indian & global farming recommendations.",
  },
  {
    id: "openai/gpt-oss-20b",
    label: "GPT-OSS 20B",
    tier: "Free Tier Lightweight",
    rpm: 10,
    rpd: 100,
    tpm: 8000,
    description: "Ultra-low latency fallback option when keeping token usage minimal.",
  },
];

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";

export const DISSERTATION_REFERENCES = [
  { id: 1, label: "IEEE Xplore — Document 10489432", url: "https://ieeexplore.ieee.org/document/10489432/2" },
  { id: 2, label: "IEEE Xplore — Document 10918484", url: "https://ieeexplore.ieee.org/document/10918484/3" },
  { id: 3, label: "IEEE Xplore — Document 10601854", url: "https://ieeexplore.ieee.org/document/10601854/4" },
  { id: 4, label: "Elsevier — Agricultural and Forest Meteorology", url: "https://linkinghub.elsevier.com/retrieve/pii/S01681923230015085" },
  { id: 5, label: "IJACSA — Vol. 16, Issue 3, No. 736", url: "http://thesai.org/Publications/ViewPaper?Volume=16&Issue=3&Code=ijacsa&SerialNo=736" },
  { id: 6, label: "Nature Scientific Reports (2025)", url: "https://www.nature.com/articles/s41598-025-03935-37" },
  { id: 7, label: "MDPI Technologies — 12(4), 438", url: "https://www.mdpi.com/2227-7080/12/4/438" },
  { id: 8, label: "MDPI Agriculture — 13(1), 959", url: "https://www.mdpi.com/2077-0472/13/1/959" },
  { id: 9, label: "MDPI Remote Sensing — 15(10), 251110", url: "https://www.mdpi.com/2072-4292/15/10/251110" },
];
