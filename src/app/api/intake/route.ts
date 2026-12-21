import { NextResponse } from "next/server";
import OpenAI from "openai";
import { INTAKE_RESPONSE_FORMAT, INTAKE_SYSTEM_PROMPT } from "@/lib/prompts";
import {
  calculateActualIntakeCostMicroUsd,
  estimateMaximumIntakeCostMicroUsd,
  INTAKE_MAX_COMPLETION_TOKENS,
  resolveIntakeModelPricing,
} from "@/lib/intake-billing";
import {
  enforceRateLimit,
  getClientIp,
  reserveDailyLlmBudget,
  settleDailyLlmBudget,
} from "@/lib/rate-limit";
import { intakeOutputSchema, intakeRequestSchema } from "@/lib/schemas";
import { makeId } from "@/lib/utils";

export const runtime = "nodejs";

const INTAKE_TIMEOUT_MS = 12_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW_SEC = 60 * 10;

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

  const modelPricing = resolveIntakeModelPricing();
  if (!modelPricing) {
    return NextResponse.json(
      {
        ok: false,
        code: "UNPRICED_INTAKE_MODEL",
        message:
          "The configured AI intake model has no verified budget price. Set OPENAI_INTAKE_MODEL to a supported, priced model or use the manual workload builder.",
      },
      { status: 503 }
    );
  }

  // 1) IP rate limiting. Production never falls back to per-instance memory.
  const ip = getClientIp(request);
  const rateLimit = await enforceRateLimit(
    "intake",
    ip,
    RATE_LIMIT_MAX_REQUESTS,
    RATE_LIMIT_WINDOW_SEC
  );
  if (rateLimit.backend === "unavailable") {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMIT_BACKEND_UNAVAILABLE",
        message:
          "AI intake is temporarily unavailable because distributed abuse protection cannot be reached. Manual workload entry and calculations still work.",
      },
      { status: 503 }
    );
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: \`Too many intake requests from your network. Try again in \${rateLimit.retryAfterSeconds}s, or use the manual form right away.\`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  // 2) Reserve a conservative, model-specific maximum before any paid API request.
  const maxCostMicroUsd = estimateMaximumIntakeCostMicroUsd({
    model: modelPricing,
    systemPrompt: INTAKE_SYSTEM_PROMPT,
    userDescription: parsedRequest.data.description,
    responseFormat: INTAKE_RESPONSE_FORMAT,
    maxCompletionTokens: INTAKE_MAX_COMPLETION_TOKENS,
  });
  const budget = await reserveDailyLlmBudget(maxCostMicroUsd);
  if (budget.status === "unavailable") {
    return NextResponse.json(
      {
        ok: false,
        code: "DAILY_BUDGET_UNAVAILABLE",
        message:
          "AI intake is temporarily unavailable because the shared daily spend limit cannot be enforced. Manual workload entry and calculations still work.",
      },
      { status: 503 }
    );
  }
  if (budget.status === "cap-reached") {
    return NextResponse.json(
      {
        ok: false,
        code: "DAILY_CAP_REACHED",
        message: \`Today's $\${budget.capUsd.toFixed(2)} AI intake safety cap has been reached. All calculations still work — use the manual form or a preset below.\`,
      },
      { status: 429 }
    );
  }
  if (budget.status === "duplicate") {
    return NextResponse.json(
      {
        ok: false,
        code: "DUPLICATE_BUDGET_RESERVATION",
        message: "This AI intake reservation was already used. Please submit the description again.",
      },
      { status: 409 }
    );
  }

  const client = new OpenAI({
    apiKey,
    timeout: INTAKE_TIMEOUT_MS,
    maxRetries: 0,
  });

  try {
    const completion = await client.chat.completions.create({
      model: modelPricing.modelId,
      // GPT-6 Luna uses non-reasoning Chat Completions for this deterministic parser.
      // Higher-priced GPT-6 models require at least low reasoning effort.
      reasoning_effort: modelPricing.reasoningEffort,
      max_completion_tokens: INTAKE_MAX_COMPLETION_TOKENS,
      response_format: INTAKE_RESPONSE_FORMAT,
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        { role: "user", content: parsedRequest.data.description },
      ],
    });

    // Settle spend before parsing output. Even malformed AI output consumed tokens.
    const actualCostMicroUsd = calculateActualIntakeCostMicroUsd(
      modelPricing,
      completion.usage
    );
    await settleDailyLlmBudget(budget.reservation, actualCostMicroUsd);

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

    // Runtime Zod validation still enforces numeric bounds and provider/model pairing.
    const sanitizedLines = validated.data.lines.map((line) => ({
      ...line,
      id: makeId("ai"),
    }));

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
    // A timeout/network error may occur after OpenAI processed and billed the request.
    // Retain the reservation as uncertain; never release it on an ambiguous failure.
    await settleDailyLlmBudget(budget.reservation, null);

    const isTimeout =
      err instanceof Error &&
      (err.name === "APIConnectionTimeoutError" ||
        err.message.toLowerCase().includes("timeout"));

    return NextResponse.json(
      {
        ok: false,
        code: isTimeout ? "TIMEOUT" : "UPSTREAM_ERROR",
        message: isTimeout
          ? "The AI intake request timed out. Any usage that may have reached the provider is reserved conservatively; please use the manual workload builder."
          : "AI intake is temporarily unavailable. Any usage that may have reached the provider is reserved conservatively; please use the manual workload builder or a preset.",
      },
      { status: isTimeout ? 504 : 502 }
    );
  }
}
