import { NextResponse } from "next/server";
import OpenAI from "openai";
import { getModelById } from "@/lib/pricing";
import { INTAKE_SYSTEM_PROMPT } from "@/lib/prompts";
import {
  enforceRateLimit,
  ESTIMATED_MAX_INTAKE_COST_USD,
  getClientIp,
  reconcileDailyLlmBudget,
  reserveDailyLlmBudget,
} from "@/lib/rate-limit";
import { intakeOutputSchema, intakeRequestSchema } from "@/lib/schemas";
import { makeId } from "@/lib/utils";

export const runtime = "nodejs";

const INTAKE_TIMEOUT_MS = 12_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_SEC = 60 * 10; // 10 requests per 10 minutes per IP

// Conservative published pricing for gpt-4o-mini budget accounting ($/1M tokens)
const MINI_INPUT_PER_1M = 0.15;
const MINI_OUTPUT_PER_1M = 0.6;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_JSON",
        message: "Could not read your request. You can still enter your workload manually below.",
      },
      { status: 400 }
    );
  }

  const parsedRequest = intakeRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        message: parsedRequest.error.issues[0]?.message ?? "Please describe your workload in 10–2,000 characters.",
      },
      { status: 400 }
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        code: "AI_DISABLED",
        message:
          "AI intake is currently turned off (no OpenAI key configured). Please use the manual workload builder or try one of the one-click presets below.",
      },
      { status: 503 }
    );
  }

  // 1) IP Rate Limiting
  const ip = getClientIp(request);
  const rateLimit = await enforceRateLimit("intake", ip, RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_SEC);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: `Too many intake requests from your network. Try again in ${rateLimit.retryAfterSeconds}s, or use the manual form right away.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  // 2) Hard Daily LLM Spend Cap ($5/day default)
  const budget = await reserveDailyLlmBudget(ESTIMATED_MAX_INTAKE_COST_USD);
  if (!budget.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "DAILY_CAP_REACHED",
        message: `Today's $${budget.capUsd.toFixed(2)} AI intake safety cap has been reached. All calculations still work 100% — just use the manual form or a preset below.`,
      },
      { status: 429 }
    );
  }

  const client = new OpenAI({ apiKey, timeout: INTAKE_TIMEOUT_MS, maxRetries: 0 });
  const model = process.env.OPENAI_INTAKE_MODEL || "gpt-4o-mini";

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0,
      max_tokens: 900,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        { role: "user", content: parsedRequest.data.description },
      ],
    });

    const usage = completion.usage;
    if (usage) {
      const actualUsd =
        (usage.prompt_tokens / 1_000_000) * MINI_INPUT_PER_1M +
        (usage.completion_tokens / 1_000_000) * MINI_OUTPUT_PER_1M;
      await reconcileDailyLlmBudget(actualUsd, ESTIMATED_MAX_INTAKE_COST_USD);
    }

    const rawText = completion.choices[0]?.message?.content;
    if (!rawText) {
      return NextResponse.json(
        {
          ok: false,
          code: "EMPTY_RESPONSE",
          message: "The AI parser returned an empty response. Please fill in your workload manually below.",
        },
        { status: 502 }
      );
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_LLM_JSON",
          message: "The AI parser returned unreadable JSON. Please use the manual form instead.",
        },
        { status: 502 }
      );
    }

    const validated = intakeOutputSchema.safeParse(rawJson);
    if (!validated.success) {
      return NextResponse.json(
        {
          ok: false,
          code: "SCHEMA_MISMATCH",
          message: "The AI output did not match our required workload schema, so nothing was applied. Please enter details manually below.",
        },
        { status: 502 }
      );
    }

    // Ensure every returned modelId exists in our catalog and aligns with provider
    const sanitizedLines = validated.data.lines.map((line) => {
      const matched = getModelById(line.modelId);
      if (matched && matched.provider === line.provider) {
        return { ...line, id: makeId("ai") };
      }
      const fallback = getModelById(line.modelId);
      if (fallback) {
        return {
          ...line,
          id: makeId("ai"),
          provider: fallback.provider,
          inferredFields: Array.from(new Set([...line.inferredFields, "provider" as const])),
        };
      }
      return {
        ...line,
        id: makeId("ai"),
        provider: "openai" as const,
        modelId: "gpt-4o",
        inferredFields: Array.from(new Set([...line.inferredFields, "provider" as const, "modelId" as const])),
      };
    });

    return NextResponse.json({
      ok: true,
      lines: sanitizedLines,
      assumptionsNote: validated.data.assumptionsNote,
      meta: {
        rateLimitRemaining: rateLimit.remaining,
        dailyCapUsd: budget.capUsd,
      },
    });
  } catch (err) {
    // Release unused budget estimate if call failed before returning tokens
    await reconcileDailyLlmBudget(0, ESTIMATED_MAX_INTAKE_COST_USD);

    const isTimeout =
      err instanceof Error &&
      (err.name === "APIConnectionTimeoutError" || err.message.toLowerCase().includes("timeout"));

    return NextResponse.json(
      {
        ok: false,
        code: isTimeout ? "TIMEOUT" : "UPSTREAM_ERROR",
        message: isTimeout
          ? "The AI intake request timed out after 12 seconds. No cost was estimated — please use the manual workload builder below."
          : "AI intake is temporarily unavailable. Please use the manual workload builder or a preset below.",
      },
      { status: isTimeout ? 504 : 502 }
    );
  }
}
