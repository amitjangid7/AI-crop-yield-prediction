import { NextResponse } from "next/server";
import { getAnalyticsPayload } from "@/lib/mlEngine";

export const runtime = "nodejs";

export async function GET() {
  try {
    const payload = getAnalyticsPayload();
    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to compute analytics.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
