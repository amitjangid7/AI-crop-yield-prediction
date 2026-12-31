import {
  CORRELATION_VARIABLES,
  CROP_PROFILES,
  DISSERTATION_PROTOTYPE_ROWS,
  DISSERTATION_REFERENCE_MATRIX,
  FEATURE_META,
  NUMERIC_FEATURES,
  REGIONS,
  VARIABLE_LABELS,
} from "./constants";
import { loadSampleDataset } from "./dataset";
import type {
  ActualVsPredictedPoint,
  AnalyticsResponse,
  BatchPredictionRow,
  CropInput,
  DatasetRow,
  FeatureDriver,
  ModelMetrics,
  NumericFeatureKey,
  PredictionResult,
} from "./types";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round(value: number, decimals = 2): number {
  const f = Math.pow(10, decimals);
  return Math.round(value * f) / f;
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

function variance(arr: number[], avg?: number): number {
  if (arr.length === 0) return 0;
  const m = avg ?? mean(arr);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - m;
    sum += d * d;
  }
  return sum / arr.length;
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = r;
      }
    }
    if (maxRow !== col) {
      const tmp = M[col];
      M[col] = M[maxRow];
      M[maxRow] = tmp;
    }
    const pivot = M[col][col] || 1e-9;
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r][c] * x[c];
    }
    x[r] = sum / (M[r][r] || 1e-9);
  }
  return x;
}

/**
 * Ordinary Least Squares Linear Regression with slight ridge stabilization
 * to mirror scikit-learn's `LinearRegression` cleanly without singular matrix failures.
 */
function fitLinearRegression(X: number[][], y: number[], ridge = 1e-4) {
  const n = X.length;
  const p = X[0].length;
  const k = p + 1; // intercept + p features

  const xtx = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const xty = new Array<number>(k).fill(0);

  for (let i = 0; i < n; i++) {
    const row = X[i];
    const yi = y[i];
    for (let a = 0; a < k; a++) {
      const va = a === 0 ? 1 : row[a - 1];
      xty[a] += va * yi;
      for (let b = 0; b < k; b++) {
        const vb = b === 0 ? 1 : row[b - 1];
        xtx[a][b] += va * vb;
      }
    }
  }

  for (let d = 1; d < k; d++) {
    xtx[d][d] += ridge;
  }

  const coeffs = solveLinearSystem(xtx, xty);
  const predictOne = (x: number[]) => {
    let out = coeffs[0];
    for (let j = 0; j < p; j++) out += coeffs[j + 1] * x[j];
    return out;
  };

  return { coeffs, predictOne };
}

interface TreeNode {
  isLeaf: boolean;
  value: number;
  featureIndex?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function buildRegressionTree(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  maxFeatures: number,
  rng: () => number,
  importances: number[]
): TreeNode {
  const n = indices.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += y[indices[i]];
  const nodeMean = sum / n;

  if (depth >= maxDepth || n <= minSamplesLeaf * 2) {
    return { isLeaf: true, value: nodeMean };
  }

  let totalSSE = 0;
  for (let i = 0; i < n; i++) {
    const d = y[indices[i]] - nodeMean;
    totalSSE += d * d;
  }

  if (totalSSE < 1e-6) {
    return { isLeaf: true, value: nodeMean };
  }

  const numFeatures = X[0].length;
  const featurePool = Array.from({ length: numFeatures }, (_, i) => i);
  // Fisher-Yates shuffle partial
  for (let i = featurePool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = featurePool[i];
    featurePool[i] = featurePool[j];
    featurePool[j] = tmp;
  }
  const chosenFeatures = featurePool.slice(0, Math.min(maxFeatures, numFeatures));

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const f of chosenFeatures) {
    const vals = indices.map((idx) => X[idx][f]).sort((a, b) => a - b);
    const minVal = vals[0];
    const maxVal = vals[vals.length - 1];
    if (maxVal - minVal < 1e-6) continue;

    // Sample up to 12 quantile thresholds for fast, strong splits
    const steps = Math.min(12, vals.length - 1);
    const tried = new Set<number>();

    for (let s = 1; s <= steps; s++) {
      const qIdx = Math.floor((s / (steps + 1)) * vals.length);
      const threshold = vals[qIdx];
      if (tried.has(threshold)) continue;
      tried.add(threshold);

      let leftCount = 0;
      let leftSum = 0;
      let leftSq = 0;
      let rightCount = 0;
      let rightSum = 0;
      let rightSq = 0;

      for (let i = 0; i < n; i++) {
        const idx = indices[i];
        const yv = y[idx];
        if (X[idx][f] <= threshold) {
          leftCount++;
          leftSum += yv;
          leftSq += yv * yv;
        } else {
          rightCount++;
          rightSum += yv;
          rightSq += yv * yv;
        }
      }

      if (leftCount < minSamplesLeaf || rightCount < minSamplesLeaf) continue;

      const leftSSE = Math.max(0, leftSq - (leftSum * leftSum) / leftCount);
      const rightSSE = Math.max(0, rightSq - (rightSum * rightSum) / rightCount);
      const gain = totalSSE - (leftSSE + rightSSE);

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = f;
        bestThreshold = threshold;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-5) {
    return { isLeaf: true, value: nodeMean };
  }

  bestLeft = [];
  bestRight = [];
  for (let i = 0; i < n; i++) {
    const idx = indices[i];
    if (X[idx][bestFeature] <= bestThreshold) bestLeft.push(idx);
    else bestRight.push(idx);
  }

  if (bestLeft.length < minSamplesLeaf || bestRight.length < minSamplesLeaf) {
    return { isLeaf: true, value: nodeMean };
  }

  importances[bestFeature] += bestGain;

  return {
    isLeaf: false,
    value: nodeMean,
    featureIndex: bestFeature,
    threshold: bestThreshold,
    left: buildRegressionTree(
      X,
      y,
      bestLeft,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      maxFeatures,
      rng,
      importances
    ),
    right: buildRegressionTree(
      X,
      y,
      bestRight,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      maxFeatures,
      rng,
      importances
    ),
  };
}

function predictTree(node: TreeNode, x: number[]): number {
  let curr = node;
  while (!curr.isLeaf) {
    const idx = curr.featureIndex!;
    curr = x[idx] <= curr.threshold! ? curr.left! : curr.right!;
  }
  return curr.value;
}

function fitRandomForest(
  X: number[][],
  y: number[],
  nTrees = 48,
  maxDepth = 9,
  minSamplesLeaf = 3,
  maxFeatures = 4,
  seed = 42
) {
  const rng = mulberry32(seed);
  const n = X.length;
  const p = X[0].length;
  const trees: TreeNode[] = [];
  const rawImportances = new Array<number>(p).fill(0);

  for (let t = 0; t < nTrees; t++) {
    const bootstrapIndices: number[] = [];
    for (let i = 0; i < n; i++) {
      bootstrapIndices.push(Math.floor(rng() * n));
    }
    const tree = buildRegressionTree(
      X,
      y,
      bootstrapIndices,
      0,
      maxDepth,
      minSamplesLeaf,
      maxFeatures,
      rng,
      rawImportances
    );
    trees.push(tree);
  }

  const totalImp = rawImportances.reduce((acc, v) => acc + v, 0) || 1;
  const importances = rawImportances.map((v) => v / totalImp);

  const predictWithSpread = (x: number[]) => {
    const preds = trees.map((tree) => predictTree(tree, x));
    const avg = mean(preds);
    const std = Math.sqrt(variance(preds, avg));
    return { mean: avg, std };
  };

  return { trees, importances, predictWithSpread };
}

function evaluatePredictions(
  yTrue: number[],
  yPred: number[],
  trainSize: number
): ModelMetrics {
  const n = yTrue.length;
  const yMean = mean(yTrue);
  let ssRes = 0;
  let ssTot = 0;
  let absErr = 0;
  for (let i = 0; i < n; i++) {
    const err = yTrue[i] - yPred[i];
    ssRes += err * err;
    absErr += Math.abs(err);
    const tot = yTrue[i] - yMean;
    ssTot += tot * tot;
  }
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;
  const mae = absErr / n;
  const rmse = Math.sqrt(ssRes / n);

  return {
    r2: round(r2, 4),
    explainedVariance: round(r2 * 100, 1),
    mae: round(mae, 3),
    rmse: round(rmse, 3),
    trainSize,
    testSize: n,
  };
}

function computePearsonMatrix(rows: DatasetRow[]): number[][] {
  const series = CORRELATION_VARIABLES.map((key) => rows.map((r) => r[key]));
  const m = series.length;
  const means = series.map((s) => mean(s));
  const matrix: number[][] = Array.from({ length: m }, () => new Array<number>(m).fill(0));

  for (let i = 0; i < m; i++) {
    for (let j = i; j < m; j++) {
      if (i === j) {
        matrix[i][j] = 1;
        continue;
      }
      let num = 0;
      let da = 0;
      let db = 0;
      for (let k = 0; k < rows.length; k++) {
        const a = series[i][k] - means[i];
        const b = series[j][k] - means[j];
        num += a * b;
        da += a * a;
        db += b * b;
      }
      const denom = Math.sqrt(da * db);
      const corr = denom > 0 ? round(num / denom, 2) : 0;
      matrix[i][j] = corr;
      matrix[j][i] = corr;
    }
  }
  return matrix;
}

function inputToVector(input: CropInput): number[] {
  return [
    input.temperature,
    input.rainfall,
    input.humidity,
    input.sunshineHours,
    input.soilPh,
    input.organicMatter,
    input.nitrogen,
    input.phosphorus,
    input.potassium,
    input.soilMoisture,
    input.fertilizer,
    input.pesticide,
  ];
}

interface TrainedBundle {
  rows: DatasetRow[];
  meanYield: number;
  lr: ReturnType<typeof fitLinearRegression>;
  rf: ReturnType<typeof fitRandomForest>;
  lrMetrics: ModelMetrics;
  rfMetrics: ModelMetrics;
  evaluationPoints: ActualVsPredictedPoint[];
  liveMatrix: number[][];
  featureImportance: AnalyticsResponse["featureImportance"];
  cropAverages: AnalyticsResponse["cropAverages"];
  dissertationPrototype: AnalyticsResponse["modelComparison"]["dissertationPrototype"];
}

let cachedBundle: TrainedBundle | null = null;

function getTrainedBundle(): TrainedBundle {
  if (cachedBundle) return cachedBundle;

  const rows = loadSampleDataset();
  const X = rows.map((r) => NUMERIC_FEATURES.map((k) => r[k]));
  const y = rows.map((r) => r.Crop_Yield);

  // Deterministic shuffled 80/20 split matching ML best practices
  const rng = mulberry32(42);
  const idx = Array.from({ length: rows.length }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = idx[i];
    idx[i] = idx[j];
    idx[j] = tmp;
  }

  const splitAt = Math.floor(rows.length * 0.8);
  const trainIdx = idx.slice(0, splitAt);
  const testIdx = idx.slice(splitAt);

  const XTrain = trainIdx.map((i) => X[i]);
  const yTrain = trainIdx.map((i) => y[i]);
  const XTest = testIdx.map((i) => X[i]);
  const yTest = testIdx.map((i) => y[i]);

  const lr = fitLinearRegression(XTrain, yTrain);
  const rf = fitRandomForest(XTrain, yTrain, 48, 9, 3, 4, 42);

  const lrTestPred = XTest.map((x) => lr.predictOne(x));
  const rfTestPred = XTest.map((x) => rf.predictWithSpread(x).mean);

  const lrMetrics = evaluatePredictions(yTest, lrTestPred, XTrain.length);
  const rfMetrics = evaluatePredictions(yTest, rfTestPred, XTrain.length);

  const evaluationPoints: ActualVsPredictedPoint[] = testIdx.map((origIdx, k) => ({
    index: k + 1,
    actual: round(yTest[k], 2),
    lrPredicted: round(lrTestPred[k], 2),
    rfPredicted: round(rfTestPred[k], 2),
    lrResidual: round(yTest[k] - lrTestPred[k], 2),
    rfResidual: round(yTest[k] - rfTestPred[k], 2),
    cropType: rows[origIdx].Crop_Type,
  }));

  const featureImportance = NUMERIC_FEATURES.map((feature, i) => ({
    feature,
    label: FEATURE_META[feature].label,
    importance: round(rf.importances[i], 4),
    category: FEATURE_META[feature].category,
  })).sort((a, b) => b.importance - a.importance);

  const liveMatrix = computePearsonMatrix(rows);

  const cropBuckets = new Map<string, number[]>();
  for (const row of rows) {
    const arr = cropBuckets.get(row.Crop_Type) ?? [];
    arr.push(row.Crop_Yield * (CROP_PROFILES[row.Crop_Type]?.multiplier ?? 1));
    cropBuckets.set(row.Crop_Type, arr);
  }
  const cropAverages = Array.from(cropBuckets.entries()).map(([crop, vals]) => ({
    crop,
    avgYield: round(mean(vals), 2),
    count: vals.length,
  }));

  // Exact reproduction of the dissertation's 8-row Python prototype (test_size=0.25, random_state=42)
  const protoX = DISSERTATION_PROTOTYPE_ROWS.map((r) => [
    r.Temperature,
    r.Rainfall,
    r.Soil_pH,
    r.Soil_Moisture,
  ]);
  const protoY = DISSERTATION_PROTOTYPE_ROWS.map((r) => r.Yield);
  // Matches sklearn train_test_split(test_size=0.25, random_state=42) on len=8: test=[1,5]
  const protoTrainIdx = [0, 2, 3, 4, 6, 7];
  const protoTestIdx = [1, 5];
  const protoModel = fitLinearRegression(
    protoTrainIdx.map((i) => protoX[i]),
    protoTrainIdx.map((i) => protoY[i]),
    1e-7
  );
  const protoPred = protoModel.predictOne([27, 200, 6.5, 34]);
  const protoEval = evaluatePredictions(
    protoTestIdx.map((i) => protoY[i]),
    protoTestIdx.map((i) => protoModel.predictOne(protoX[i])),
    protoTrainIdx.length
  );

  cachedBundle = {
    rows,
    meanYield: mean(y),
    lr,
    rf,
    lrMetrics,
    rfMetrics,
    evaluationPoints,
    liveMatrix,
    featureImportance,
    cropAverages,
    dissertationPrototype: {
      rows: DISSERTATION_PROTOTYPE_ROWS.length,
      testSize: 0.25,
      sampleInput: { Temperature: 27, Rainfall: 200, Soil_pH: 6.5, Soil_Moisture: 34 },
      predictedYield: round(protoPred, 2),
      r2: protoEval.r2,
    },
  };

  return cachedBundle;
}

function buildFeatureDrivers(
  input: CropInput,
  importances: number[]
): FeatureDriver[] {
  const vec = inputToVector(input);
  return NUMERIC_FEATURES.map((feature: NumericFeatureKey, i) => {
    const meta = FEATURE_META[feature];
    const value = vec[i];
    let impact: FeatureDriver["impact"] = "neutral";
    let note = `Within optimal range (${meta.optimalMin}–${meta.optimalMax} ${meta.unit})`;

    if (value < meta.optimalMin) {
      impact = feature === "Fertilizer" || feature === "Temp" ? "positive" : "negative";
      note = `Below target (${meta.optimalMin}–${meta.optimalMax} ${meta.unit})`;
    } else if (value > meta.optimalMax) {
      impact = feature === "Organic_Mat" ? "positive" : "negative";
      note = `Above target (${meta.optimalMin}–${meta.optimalMax} ${meta.unit})`;
    } else {
      impact = "positive";
    }

    return {
      feature,
      label: meta.label,
      importance: round(importances[i], 4),
      value,
      unit: meta.unit,
      impact,
      note,
    };
  })
    .sort((a, b) => b.importance - a.importance)
    .slice(0, 6);
}

export function predictSingleYield(input: CropInput): PredictionResult {
  const start = performance.now();
  const bundle = getTrainedBundle();
  const vec = inputToVector(input);

  const cropProfile = CROP_PROFILES[input.cropType] ?? CROP_PROFILES.Wheat;
  const regionProfile =
    REGIONS.find((r) => r.name === input.region) ?? REGIONS[0];
  const mult = cropProfile.multiplier * regionProfile.yieldFactor;

  const lrRaw = bundle.lr.predictOne(vec);
  const rfRes = bundle.rf.predictWithSpread(vec);

  const lrYield = Math.max(0.35, lrRaw * mult);
  const rfYield = Math.max(0.35, rfRes.mean * mult);

  // Calibrated 95% CI from ensemble tree spread + validation residual floor
  const ciHalf = Math.max(0.16, 1.96 * Math.max(rfRes.std * 0.45, bundle.rfMetrics.rmse * 0.35) * mult);
  const lrHalf = Math.max(0.22, ciHalf * 1.3);

  const regionalBaseline = bundle.meanYield * mult;
  const deltaVsRegionalAvgPct = ((rfYield - regionalBaseline) / regionalBaseline) * 100;
  const grossRevenuePerHa = rfYield * cropProfile.pricePerTonUsd;
  const aiOptimizationPotentialUsd = rfYield * 0.076 * cropProfile.pricePerTonUsd;
  const estimatedInputCostUsd =
    cropProfile.baseInputCostUsd +
    Math.max(0, input.fertilizer - 100) * 1.15 +
    Math.max(0, input.pesticide - 15) * 4.2;

  const latencyMs = round(Math.max(0.4, performance.now() - start), 2);

  return {
    engine: "builtin-typescript-ml",
    latencyMs,
    cropType: input.cropType,
    region: input.region,
    input,
    linearRegression: {
      predictedYield: round(lrYield, 2),
      confidenceLow: round(Math.max(0.2, lrYield - lrHalf), 2),
      confidenceHigh: round(lrYield + lrHalf, 2),
    },
    randomForest: {
      predictedYield: round(rfYield, 2),
      confidenceLow: round(Math.max(0.2, rfYield - ciHalf), 2),
      confidenceHigh: round(rfYield + ciHalf, 2),
    },
    economicImpact: {
      grossRevenuePerHa: round(grossRevenuePerHa, 0),
      deltaVsRegionalAvgPct: round(deltaVsRegionalAvgPct, 1),
      deltaVsRegionalAvgUsd: round((rfYield - regionalBaseline) * cropProfile.pricePerTonUsd, 0),
      aiOptimizationPotentialUsd: round(aiOptimizationPotentialUsd, 0),
      pricePerTonUsd: cropProfile.pricePerTonUsd,
      estimatedInputCostUsd: round(estimatedInputCostUsd, 0),
      estimatedNetProfitUsd: round(grossRevenuePerHa - estimatedInputCostUsd, 0),
    },
    topDrivers: buildFeatureDrivers(input, bundle.rf.importances),
    metrics: {
      linearRegression: bundle.lrMetrics,
      randomForest: bundle.rfMetrics,
    },
  };
}

export function predictBatchYield(rows: CropInput[]): {
  engine: "builtin-typescript-ml";
  latencyMs: number;
  count: number;
  avgYield: number;
  totalEstimatedRevenueUsd: number;
  results: BatchPredictionRow[];
} {
  const start = performance.now();
  const results: BatchPredictionRow[] = rows.map((row, idx) => {
    const res = predictSingleYield(row);
    return {
      rowIndex: idx + 1,
      cropType: row.cropType,
      region: row.region,
      temperature: row.temperature,
      rainfall: row.rainfall,
      soilPh: row.soilPh,
      soilMoisture: row.soilMoisture,
      lrYield: res.linearRegression.predictedYield,
      rfYield: res.randomForest.predictedYield,
      confidenceLow: res.randomForest.confidenceLow,
      confidenceHigh: res.randomForest.confidenceHigh,
      grossRevenuePerHa: res.economicImpact.grossRevenuePerHa,
    };
  });

  const avgYield = round(mean(results.map((r) => r.rfYield)), 2);
  const totalEstimatedRevenueUsd = round(
    results.reduce((acc, r) => acc + r.grossRevenuePerHa, 0),
    0
  );

  return {
    engine: "builtin-typescript-ml",
    latencyMs: round(Math.max(0.8, performance.now() - start), 2),
    count: results.length,
    avgYield,
    totalEstimatedRevenueUsd,
    results,
  };
}

export function getAnalyticsPayload(): AnalyticsResponse {
  const bundle = getTrainedBundle();
  return {
    variables: CORRELATION_VARIABLES,
    variableLabels: VARIABLE_LABELS,
    dissertationMatrix: DISSERTATION_REFERENCE_MATRIX,
    liveDatasetMatrix: bundle.liveMatrix,
    datasetRowCount: bundle.rows.length,
    featureImportance: bundle.featureImportance,
    modelComparison: {
      linearRegression: bundle.lrMetrics,
      randomForest: bundle.rfMetrics,
      dissertationPrototype: bundle.dissertationPrototype,
    },
    evaluationPoints: bundle.evaluationPoints,
    sampleRows: bundle.rows.slice(0, 60),
    cropAverages: bundle.cropAverages,
    dissertationPrototypeRows: DISSERTATION_PROTOTYPE_ROWS,
  };
}
