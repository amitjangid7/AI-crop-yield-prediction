import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as groqGet, POST as groqPost } from "@/app/api/groq/route";
import { DEFAULT_CROP_INPUT } from "@/lib/constants";
import { predictSingleYield } from "@/lib/mlEngine";

const originalKey = process.env.GROQ_API_KEY;
const originalModel = process.env.GROQ_MODEL;

describe("/api/groq proxy route", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_MODEL;
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.GROQ_MODEL;
    else process.env.GROQ_MODEL = originalModel;
  });

  it("GET reports config status without ever exposing the API key", async () => {
    process.env.GROQ_API_KEY = "gsk_super_secret_value";
    const res = await groqGet();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.configured).toBe(true);
    expect(JSON.stringify(json)).not.toContain("gsk_super_secret_value");
  });

  it("falls back gracefully with SSE stream when GROQ_API_KEY is missing in auto mode", async () => {
    const prediction = predictSingleYield(DEFAULT_CROP_INPUT);
    const req = new NextRequest("http://localhost:3000/api/groq", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "auto",
        prediction,
        messages: [{ role: "user", content: "Explain my irrigation plan" }],
      }),
    });
    const res = await groqPost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("X-AgriYield-Source")).toBe("fallback");
    const body = await res.text();
    expect(body).toContain("Offline Advisor");
    expect(body).toContain('"type":"done"');
  });

  it("returns 429 with Retry-After and fallbackAdvice when Groq rate-limits", async () => {
    process.env.GROQ_API_KEY = "gsk_test_key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: "Rate limit" } }), {
          status: 429,
          headers: {
            "Retry-After": "18",
            "x-ratelimit-remaining-requests": "0",
          },
        })
      )
    );

    const prediction = predictSingleYield(DEFAULT_CROP_INPUT);
    const req = new NextRequest("http://localhost:3000/api/groq", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "auto",
        model: "qwen/qwen3.8-27b",
        prediction,
        messages: [{ role: "user", content: "Optimize my NPK dose" }],
      }),
    });
    const res = await groqPost(req);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("18");
    const data = await res.json();
    expect(data.code).toBe("RATE_LIMITED");
    expect(data.retryAfter).toBe(18);
    expect(data.fallbackAdvice).toContain("Phosphorus");
  });

  it("streams normalized SSE chunks from Groq Cloud when upstream succeeds", async () => {
    process.env.GROQ_API_KEY = "gsk_test_key";
    const encoder = new TextEncoder();
    const mockUpstream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              choices: [{ delta: { content: "Maintain soil moisture " } }],
            })}\n\n`
          )
        );
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              choices: [{ delta: { content: "near 38%." } }],
            })}\n\n`
          )
        );
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(mockUpstream, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream",
          "x-ratelimit-remaining-requests": "9",
        },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const req = new NextRequest("http://localhost:3000/api/groq", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "groq",
        model: "openai/gpt-oss-120b",
        messages: [{ role: "user", content: "Quick moisture tip?" }],
      }),
    });
    const res = await groqPost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("X-AgriYield-Source")).toBe("groq");

    const text = await res.text();
    expect(text).toContain("Maintain soil moisture ");
    expect(text).toContain("near 38%.");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer gsk_test_key");
  });

  it("rejects invalid payloads with 400", async () => {
    const req = new NextRequest("http://localhost:3000/api/groq", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [] }),
    });
    const res = await groqPost(req);
    expect(res.status).toBe(400);
  });
});
