import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildFallbackAdvice } from "@/lib/fallbackAdvisor";
import {
  buildPredictionContextBlock,
  buildSystemPrompt,
  extractRateLimitSnapshot,
  GROQ_CHAT_COMPLETIONS_URL,
  resolveGroqModel,
} from "@/lib/groqClient";
import type { CropInput, PredictionResult } from "@/lib/types";

export const runtime = "nodejs";

const groqRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(2000),
      })
    )
    .min(1)
    .max(12),
  model: z.string().optional(),
  mode: z.enum(["auto", "groq", "fallback"]).default("auto"),
  prediction: z.any().optional(),
  input: z.any().optional(),
});

function createSseStreamFromText(
  text: string,
  meta: { source: "groq" | "fallback"; model: string; reason?: string }
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const words = text.split(/(\s+)/);

  return new ReadableStream({
    async start(controller) {
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: "meta", ...meta })}\n\n`)
      );
      for (const chunk of words) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "delta", content: chunk })}\n\n`)
        );
      }
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`));
      controller.close();
    },
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = groqRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid chat request payload.", details: parsed.error.issues },
      { status: 400 }
    );
  }

  const { messages, model: requestedModel, mode } = parsed.data;
  const prediction = (parsed.data.prediction ?? null) as PredictionResult | null;
  const input = (parsed.data.input ?? null) as CropInput | null;
  const lastUserQuestion =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  const apiKey = process.env.GROQ_API_KEY?.trim();
  const model = resolveGroqModel(requestedModel);

  // Explicit offline fallback mode requested by user
  if (mode === "fallback") {
    const text = buildFallbackAdvice({ question: lastUserQuestion, prediction, input });
    return new Response(
      createSseStreamFromText(text, {
        source: "fallback",
        model: "rule-based-agronomist",
        reason: "Offline Advisor Mode enabled by user.",
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-AgriYield-Source": "fallback",
        },
      }
    );
  }

  // Missing API key handling (never leak secrets)
  if (!apiKey) {
    if (mode === "groq") {
      return NextResponse.json(
        {
          error:
            "GROQ_API_KEY is not configured on the server. Add it to .env.local or switch to Offline Advisor Mode.",
          code: "MISSING_API_KEY",
        },
        { status: 503 }
      );
    }
    const text = buildFallbackAdvice({ question: lastUserQuestion, prediction, input });
    return new Response(
      createSseStreamFromText(text, {
        source: "fallback",
        model: "rule-based-agronomist",
        reason: "GROQ_API_KEY not set — showing Offline Advisor fallback.",
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-AgriYield-Source": "fallback",
        },
      }
    );
  }

  // Compact context window to stay safely within free-tier TPM (8,000/min)
  const contextBlock = buildPredictionContextBlock(prediction, input);
  const systemMessage = contextBlock
    ? `${buildSystemPrompt()}\n\nCurrent field telemetry:\n${contextBlock}`
    : buildSystemPrompt();

  const upstreamMessages = [
    { role: "system", content: systemMessage },
    ...messages.slice(-6),
  ];

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: upstreamMessages,
        temperature: 0.35,
        max_tokens: 480,
        stream: true,
      }),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error contacting Groq Cloud.";
    return NextResponse.json(
      { error: `Failed to reach Groq Cloud API: ${msg}`, code: "UPSTREAM_UNREACHABLE" },
      { status: 502 }
    );
  }

  const rateLimits = extractRateLimitSnapshot(upstreamRes.headers);

  if (upstreamRes.status === 429) {
    const retryAfter = rateLimits.retryAfter ?? 30;
    return NextResponse.json(
      {
        error: `Groq Cloud free-tier rate limit reached (429). Retry after ${retryAfter}s, try a lighter model (openai/gpt-oss-20b), or toggle Offline Advisor Mode.`,
        code: "RATE_LIMITED",
        retryAfter,
        rateLimits,
        fallbackAdvice: buildFallbackAdvice({
          question: lastUserQuestion,
          prediction,
          input,
        }),
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfter),
        },
      }
    );
  }

  if (!upstreamRes.ok || !upstreamRes.body) {
    const detail = await upstreamRes.text().catch(() => "");
    return NextResponse.json(
      {
        error: `Groq Cloud returned HTTP ${upstreamRes.status}. ${detail.slice(0, 240)}`,
        code: "UPSTREAM_ERROR",
        rateLimits,
      },
      { status: upstreamRes.status >= 400 ? upstreamRes.status : 502 }
    );
  }

  // Transform OpenAI-compatible SSE chunks into normalized AgriYield SSE stream
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const upstreamReader = upstreamRes.body.getReader();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({
            type: "meta",
            source: "groq",
            model,
            rateLimits,
          })}\n\n`
        )
      );

      let buffer = "";
      try {
        while (true) {
          const { done, value } = await upstreamReader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const dataStr = line.slice(5).trim();
            if (!dataStr) continue;
            if (dataStr === "[DONE]") {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
              );
              controller.close();
              return;
            }
            try {
              const json = JSON.parse(dataStr);
              const delta = json?.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length > 0) {
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({ type: "delta", content: delta })}\n\n`
                  )
                );
              }
            } catch {
              // Ignore partial non-JSON lines safely
            }
          }
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`));
        controller.close();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Stream interrupted";
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "error", error: msg })}\n\n`)
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-AgriYield-Source": "groq",
      "X-AgriYield-Model": model,
    },
  });
}

export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.GROQ_API_KEY?.trim()),
    defaultModel: resolveGroqModel(),
    endpoint: GROQ_CHAT_COMPLETIONS_URL,
  });
}
