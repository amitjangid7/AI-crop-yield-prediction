import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as predictPost } from "@/app/api/predict/route";
import { GET as analyticsGet } from "@/app/api/analytics/route";
import { DEFAULT_CROP_INPUT } from "@/lib/constants";
import { getAnalyticsPayload, predictBatchYield, predictSingleYield } from "@/lib/mlEngine";
import { parseUploadedCsv } from "@/lib/validation";

describe("AgriYield AI ML Engine & /api/predict", () => {
  it("computes single dual-model predictions with valid CIs and economics", () => {
    const result = predictSingleYield(DEFAULT_CROP_INPUT);
    expect(result.engine).toBe("builtin-typescript-ml");
    expect(result.randomForest.predictedYield).toBeGreaterThan(0.5);
    expect(result.linearRegression.predictedYield).toBeGreaterThan(0.5);
    expect(result.randomForest.confidenceLow).toBeLessThan(
      result.randomForest.predictedYield
    );
    expect(result.randomForest.confidenceHigh).toBeGreaterThan(
      result.randomForest.predictedYield
    );
    expect(result.economicImpact.grossRevenuePerHa).toBeGreaterThan(0);
    expect(result.topDrivers.length).toBeGreaterThanOrEqual(4);
    expect(result.latencyMs).toBeLessThan(1000);
  });

  it("shows higher yield under optimal conditions than severe heat stress", () => {
    const optimal = predictSingleYield({
      ...DEFAULT_CROP_INPUT,
      temperature: 24,
      rainfall: 205,
      soilPh: 6.5,
      soilMoisture: 40,
      phosphorus: 58,
      nitrogen: 102,
      fertilizer: 125,
    });
    const stressed = predictSingleYield({
      ...DEFAULT_CROP_INPUT,
      temperature: 36,
      rainfall: 100,
      soilPh: 7.7,
      soilMoisture: 18,
      phosphorus: 22,
      nitrogen: 45,
      fertilizer: 210,
    });
    expect(optimal.randomForest.predictedYield).toBeGreaterThan(
      stressed.randomForest.predictedYield
    );
  });

  it("returns exact 13x13 correlation matrices and feature importances summing near 1", async () => {
    const analytics = getAnalyticsPayload();
    expect(analytics.variables).toHaveLength(13);
    expect(analytics.dissertationMatrix).toHaveLength(13);
    expect(analytics.liveDatasetMatrix).toHaveLength(13);
    expect(analytics.datasetRowCount).toBe(360);

    const impSum = analytics.featureImportance.reduce((acc, f) => acc + f.importance, 0);
    expect(impSum).toBeGreaterThan(0.98);
    expect(impSum).toBeLessThan(1.02);

    const res = await analyticsGet();
    expect(res.status).toBe(200);
  });

  it("handles POST /api/predict single and rejects invalid inputs with 400", async () => {
    const okReq = new NextRequest("http://localhost:3000/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "single", input: DEFAULT_CROP_INPUT }),
    });
    const okRes = await predictPost(okReq);
    expect(okRes.status).toBe(200);
    const json = await okRes.json();
    expect(json.cropType).toBe("Wheat");
    expect(typeof json.randomForest.predictedYield).toBe("number");

    const badReq = new NextRequest("http://localhost:3000/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "single", input: { ...DEFAULT_CROP_INPUT, soilPh: 99 } }),
    });
    const badRes = await predictPost(badReq);
    expect(badRes.status).toBe(400);
  });

  it("parses uploaded CSV and scores batch rows", async () => {
    const csv = [
      "Temp,Rainfall,Humidity,Sunshine_Hrs,Soil_pH,Organic_Mat,Nitrogen,Phosphorus,Potassium,Soil_Moist,Fertilizer,Pesticide,Crop_Type,Region",
      '27,200,64,7.4,6.5,3.2,88,50,62,34,130,20,Wheat,"Indo-Gangetic Plain (UP)"',
      '24,215,68,7.1,6.4,3.8,96,56,68,40,120,18,Rice,"Eastern Delta (WB)"',
    ].join("\n");
    const parsed = parseUploadedCsv(csv);
    expect(parsed.rows).toHaveLength(2);
    const batch = predictBatchYield(parsed.rows);
    expect(batch.count).toBe(2);
    expect(batch.avgYield).toBeGreaterThan(0);

    const req = new NextRequest("http://localhost:3000/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "batch", rows: parsed.rows }),
    });
    const res = await predictPost(req);
    expect(res.status).toBe(200);
  });
});
