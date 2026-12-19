import { z } from "zod";

export const providerIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
]);

export const taskTypeSchema = z.enum([
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
]);

export const qualityRequirementSchema = z.enum(["frontier", "balanced", "cheapest"]);

export const inferredFieldNameSchema = z.enum([
  "name",
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchEligibleShare",
]);

export const workloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1, "Give this workload line a short name").max(80),
  provider: providerIdSchema,
  modelId: z.string().min(1, "Select a model").max(64),
  requestsPerMonth: z.coerce
    .number()
    .finite()
    .int("Must be a whole number")
    .min(1, "At least 1 request/month")
    .max(1_000_000_000, "Max 1B requests/month"),
  avgInputTokens: z.coerce
    .number()
    .finite()
    .int("Must be a whole number")
    .min(1, "At least 1 input token")
    .max(1_000_000, "Max 1M input tokens"),
  avgOutputTokens: z.coerce
    .number()
    .finite()
    .int("Must be a whole number")
    .min(0, "Cannot be negative")
    .max(200_000, "Max 200K output tokens"),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPrefixShare: z.coerce
    .number()
    .finite()
    .min(0, "0% to 95%")
    .max(95, "Max 95% repeated prefix"),
  batchEligibleShare: z.coerce
    .number()
    .finite()
    .min(0, "0% to 100%")
    .max(100, "Max 100% batch eligible"),
  inferredFields: z.array(inferredFieldNameSchema).optional(),
});

export const workloadFormSchema = z.object({
  lines: z.array(workloadLineSchema).min(1, "Add at least one workload line").max(12, "Max 12 workload lines"),
});

export type WorkloadFormValues = z.infer<typeof workloadFormSchema>;

/** Plain-English intake request */
export const INTAKE_MAX_CHARS = 2000;

export const intakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Describe your workload in at least 10 characters.")
    .max(INTAKE_MAX_CHARS, `Please keep your description under ${INTAKE_MAX_CHARS} characters.`),
});

/** Strict structured JSON output expected from OpenAI intake parser */
export const intakeLineOutputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  provider: providerIdSchema,
  modelId: z.string().min(1).max(64),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(1_000_000),
  avgOutputTokens: z.number().int().min(0).max(200_000),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPrefixShare: z.number().min(0).max(95),
  batchEligibleShare: z.number().min(0).max(100),
  inferredFields: z.array(inferredFieldNameSchema).default([]),
});

export const intakeOutputSchema = z.object({
  lines: z.array(intakeLineOutputSchema).min(1).max(8),
  assumptionsNote: z.string().max(400).optional().default(""),
});

export type IntakeOutput = z.infer<typeof intakeOutputSchema>;

/** Lead capture / save report schema */
export const spendBandSchema = z.enum([
  "under_500",
  "500_2000",
  "2000_10000",
  "10000_50000",
  "over_50000",
]);

export const leadCaptureSchema = z.object({
  email: z.string().trim().email("Enter a valid work or personal email"),
  companyName: z.string().trim().max(100).optional().default(""),
  role: z.string().trim().max(80).optional().default(""),
  monthlySpendBand: spendBandSchema.optional(),
  intent: z.enum(["save_report", "meterline_call", "price_alerts"]).optional().default("save_report"),
  /** Anti-bot honeypot field; must stay empty */
  website: z.string().max(0).optional().default(""),
});

export const saveReportRequestSchema = z.object({
  lead: leadCaptureSchema,
  title: z.string().trim().min(1).max(120).optional(),
  lines: z.array(workloadLineSchema).min(1).max(12),
});
