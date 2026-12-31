import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_CROP_INPUT } from "@/lib/constants";
import { predictBatchYield, predictSingleYield } from "@/lib/mlEngine";
import { cropInputSchema, predictRequestSchema } from "@/lib/validation";
import type { CropInput, PredictionResult } from "@/lib/types";

export const runtime = "nodejs";

async function tryPythonMlService(input: CropInput): Promise<PredictionResult | null> {
  const baseUrl = process.env.ML_SERVICE_URL?.trim();
  if (!baseUrl) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1800);

  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    // Merge with TypeScript driver notes/cost fields for consistent UI schema
    const local = predictSingleYield(input);
    return {
      ...local,
      engine: "python-fastapi-sklearn",
      latencyMs: data.latencyMs ?? local.latencyMs,
      linearRegression: data.linearRegression ?? local.linearRegression,
      randomForest: data.randomForest ?? local.randomForest,
      metrics: data.metrics ?? local.metrics,
      economicImpact: {
        ...local.economicImpact,
        ...(data.economicImpact ?? {}),
      },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = predictRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed for prediction inputs.",
          details: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    if (parsed.data.mode === "batch") {
      const batch = predictBatchYield(parsed.data.rows);
      return NextResponse.json(batch, { status: 200 });
    }

    const candidate: CropInput = parsed.data.input
      ? parsed.data.input
      : cropInputSchema.parse({
          ...DEFAULT_CROP_INPUT,
          ...parsed.data,
        });

    const pythonResult = await tryPythonMlService(candidate);
    const result = pythonResult ?? predictSingleYield(candidate);

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Prediction engine error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
