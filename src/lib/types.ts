export type CropType =
  | "Wheat"
  | "Rice"
  | "Maize"
  | "Soybean"
  | "Cotton"
  | "Sugarcane";

export type RegionName =
  | "Indo-Gangetic Plain (UP)"
  | "Punjab Wheat Belt"
  | "Deccan Plateau (MH)"
  | "Eastern Delta (WB)"
  | "Central Highlands (MP)"
  | "Southern Cauvery Basin";

export type NumericFeatureKey =
  | "Temp"
  | "Rainfall"
  | "Humidity"
  | "Sunshine_Hrs"
  | "Soil_pH"
  | "Organic_Mat"
  | "Nitrogen"
  | "Phosphorus"
  | "Potassium"
  | "Soil_Moist"
  | "Fertilizer"
  | "Pesticide";

export type CorrelationVariableKey = NumericFeatureKey | "Crop_Yield";

export interface CropInput {
  temperature: number;
  rainfall: number;
  humidity: number;
  sunshineHours: number;
  soilPh: number;
  organicMatter: number;
  soilMoisture: number;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  fertilizer: number;
  pesticide: number;
  cropType: CropType;
  region: RegionName;
}

export interface DatasetRow {
  Temp: number;
  Rainfall: number;
  Humidity: number;
  Sunshine_Hrs: number;
  Soil_pH: number;
  Organic_Mat: number;
  Nitrogen: number;
  Phosphorus: number;
  Potassium: number;
  Soil_Moist: number;
  Fertilizer: number;
  Pesticide: number;
  Crop_Yield: number;
  Crop_Type: CropType;
  Region: string;
}

export interface ModelPrediction {
  predictedYield: number;
  confidenceLow: number;
  confidenceHigh: number;
}

export interface ModelMetrics {
  r2: number;
  explainedVariance: number;
  mae: number;
  rmse: number;
  trainSize: number;
  testSize: number;
}

export interface FeatureDriver {
  feature: NumericFeatureKey;
  label: string;
  importance: number;
  value: number;
  unit: string;
  impact: "positive" | "negative" | "neutral";
  note: string;
}

export interface EconomicImpact {
  grossRevenuePerHa: number;
  deltaVsRegionalAvgPct: number;
  deltaVsRegionalAvgUsd: number;
  aiOptimizationPotentialUsd: number;
  pricePerTonUsd: number;
  estimatedInputCostUsd: number;
  estimatedNetProfitUsd: number;
}

export interface PredictionResult {
  engine: "builtin-typescript-ml" | "python-fastapi-sklearn";
  latencyMs: number;
  cropType: CropType;
  region: RegionName;
  input: CropInput;
  linearRegression: ModelPrediction;
  randomForest: ModelPrediction;
  economicImpact: EconomicImpact;
  topDrivers: FeatureDriver[];
  metrics: {
    linearRegression: ModelMetrics;
    randomForest: ModelMetrics;
  };
}

export interface BatchPredictionRow {
  rowIndex: number;
  cropType: CropType;
  region: string;
  temperature: number;
  rainfall: number;
  soilPh: number;
  soilMoisture: number;
  lrYield: number;
  rfYield: number;
  confidenceLow: number;
  confidenceHigh: number;
  grossRevenuePerHa: number;
}

export interface ActualVsPredictedPoint {
  index: number;
  actual: number;
  lrPredicted: number;
  rfPredicted: number;
  lrResidual: number;
  rfResidual: number;
  cropType: string;
}

export interface AnalyticsResponse {
  variables: CorrelationVariableKey[];
  variableLabels: Record<CorrelationVariableKey, string>;
  dissertationMatrix: number[][];
  liveDatasetMatrix: number[][];
  datasetRowCount: number;
  featureImportance: Array<{
    feature: NumericFeatureKey;
    label: string;
    importance: number;
    category: "Weather" | "Soil" | "Nutrients" | "Management";
  }>;
  modelComparison: {
    linearRegression: ModelMetrics;
    randomForest: ModelMetrics;
    dissertationPrototype: {
      rows: number;
      testSize: number;
      sampleInput: {
        Temperature: number;
        Rainfall: number;
        Soil_pH: number;
        Soil_Moisture: number;
      };
      predictedYield: number;
      r2: number;
    };
  };
  evaluationPoints: ActualVsPredictedPoint[];
  sampleRows: DatasetRow[];
  cropAverages: Array<{ crop: string; avgYield: number; count: number }>;
  dissertationPrototypeRows: Array<{
    Temperature: number;
    Rainfall: number;
    Soil_pH: number;
    Soil_Moisture: number;
    Yield: number;
  }>;
}

export interface GroqModelOption {
  id: string;
  label: string;
  tier: string;
  rpm: number;
  rpd: number;
  tpm: number;
  description: string;
}

export interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string;
  source?: "groq" | "fallback";
  createdAt: string;
  error?: string;
}

export type AppTab = "overview" | "predict" | "analytics" | "copilot" | "docs";
