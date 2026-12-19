import { WorkloadLineInput } from "@/types/optimizer";

export interface WorkloadPreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  lines: WorkloadLineInput[];
}

export const WORKLOAD_PRESETS: WorkloadPreset[] = [
  {
    id: "support-plus-nightly",
    label: "Support bot + ticket tagger",
    badge: "High savings",
    description: "Classic SaaS stack running GPT-4o on live support chats and nightly ticket tagging.",
    lines: [
      {
        id: "preset_support_chat",
        name: "Customer support bot",
        provider: "openai",
        modelId: "gpt-4o",
        requestsPerMonth: 180_000,
        avgInputTokens: 2_400,
        avgOutputTokens: 450,
        taskType: "chat",
        qualityRequirement: "balanced",
        repeatedPrefixShare: 60,
        batchEligibleShare: 0,
      },
      {
        id: "preset_ticket_tagger",
        name: "Nightly ticket classification",
        provider: "openai",
        modelId: "gpt-4o",
        requestsPerMonth: 450_000,
        avgInputTokens: 850,
        avgOutputTokens: 80,
        taskType: "classification",
        qualityRequirement: "cheapest",
        repeatedPrefixShare: 45,
        batchEligibleShare: 100,
      },
    ],
  },
  {
    id: "ai-devtools-startup",
    label: "RAG docs + PR reviewer",
    badge: "Enterprise scale",
    description: "Series A devtool team spending heavily on Claude Opus for both code review and doc Q&A.",
    lines: [
      {
        id: "preset_pr_review",
        name: "Automated PR code review",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 65_000,
        avgInputTokens: 4_800,
        avgOutputTokens: 900,
        taskType: "code",
        qualityRequirement: "frontier",
        repeatedPrefixShare: 35,
        batchEligibleShare: 30,
      },
      {
        id: "preset_docs_rag",
        name: "Docs RAG assistant",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 120_000,
        avgInputTokens: 3_600,
        avgOutputTokens: 420,
        taskType: "rag",
        qualityRequirement: "balanced",
        repeatedPrefixShare: 50,
        batchEligibleShare: 0,
      },
      {
        id: "preset_digest",
        name: "Weekly changelog summariser",
        provider: "openai",
        modelId: "gpt-4.1",
        requestsPerMonth: 25_000,
        avgInputTokens: 5_200,
        avgOutputTokens: 600,
        taskType: "summarisation",
        qualityRequirement: "balanced",
        repeatedPrefixShare: 15,
        batchEligibleShare: 100,
      },
    ],
  },
  {
    id: "already-efficient",
    label: "Already-efficient stack",
    badge: "< $50/mo savings",
    description: "Lean indie app already running Llama 3.1 8B on Groq for tagging and small volume.",
    lines: [
      {
        id: "preset_lean_tagger",
        name: "Feedback sentiment tagger",
        provider: "groq",
        modelId: "llama-3.1-8b-instant",
        requestsPerMonth: 35_000,
        avgInputTokens: 450,
        avgOutputTokens: 35,
        taskType: "classification",
        qualityRequirement: "cheapest",
        repeatedPrefixShare: 10,
        batchEligibleShare: 0,
      },
    ],
  },
];

export const INTAKE_EXAMPLES: string[] = [
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.",
  "Our B2B SaaS runs Claude Opus for 60k automated PR reviews per month (around 5k input tokens) and Gemini Pro to summarize 15k call transcripts overnight.",
  "We use Mistral Large for 100k RAG Q&A queries monthly with shared product docs in context, plus Llama 70B for 300k simple email classifications.",
];

export const DEFAULT_WORKLOAD_LINES: WorkloadLineInput[] = WORKLOAD_PRESETS[0].lines;
