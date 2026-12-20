# Model Quality Tiers

TokenWise stores an ordinal, task-specific quality placement for each model. These tiers are selection heuristics; they are not benchmark scores, guarantees, or claims that two models have equivalent quality.

## How to read the tiers

- **Tier 3 — Frontier placement:** the highest modeled placement for that task in this catalogue.
- **Tier 2 — Balanced placement:** a middle modeled placement for that task.
- **Tier 1 — Utility placement:** the lowest modeled placement for that task.

The quality choices map to a minimum placement: **Must stay frontier** requires Tier 3; **Good enough is fine** requires Tier 2 or higher; **Cheapest that works** requires Tier 1 or higher. The optimizer applies this floor independently for chat, classification, summarisation, code, RAG, and agentic workloads. A model can qualify for one task and fail another.

The rank mapping remains qualitative even where a public benchmark exists. A benchmark-informed label means a relevant public result is available; it does not mean the rank was calculated from the benchmark or that the model will match another model on a user's prompts.

## Task-specific placement matrix

| Model | Provider | Chat | Classif. | Summar. | Code | RAG/Q&A | Agentic | Code evidence |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| GPT-6.3 Astra | OpenAI | 3 | 3 | 3 | 3 | 3 | 3 | Benchmark-informed |
| GPT-6.2 Sol | OpenAI | 3 | 3 | 3 | 2 | 3 | 2 | Benchmark-informed |
| GPT-6 Luna | OpenAI | 1 | 2 | 2 | 1 | 1 | 1 | Heuristic |
| GPT-4o (Legacy) | OpenAI | 2 | 3 | 2 | 2 | 2 | 2 | Heuristic |
| GPT-4.1 (Legacy) | OpenAI | 2 | 3 | 2 | 2 | 2 | 2 | Heuristic |
| GPT-5 Mini (Legacy) | OpenAI | 2 | 2 | 2 | 2 | 2 | 1 | Heuristic; unavailable for new estimates |
| Claude Opus 5.5 | Anthropic | 3 | 3 | 3 | 3 | 3 | 3 | Benchmark-informed |
| Claude Sonnet 5.5 | Anthropic | 3 | 3 | 3 | 3 | 3 | 3 | Benchmark-informed |
| Claude Haiku 5.5 | Anthropic | 2 | 2 | 2 | 1 | 2 | 1 | Benchmark-informed |
| Gemini 3.1 Pro | Google | 3 | 3 | 3 | 3 | 3 | 3 | Heuristic |
| Gemini 3.8 Flash | Google | 2 | 3 | 3 | 2 | 3 | 2 | Benchmark-informed |
| Gemini 2.5 Flash-Lite | Google | 1 | 2 | 2 | 1 | 1 | 1 | Heuristic |
| Mistral Large 4 | Mistral | 3 | 3 | 3 | 2 | 2 | 2 | Heuristic |
| Mistral Small 4 | Mistral | 2 | 2 | 2 | 1 | 2 | 1 | Heuristic |
| Ministral 3 (3B) | Mistral | 1 | 1 | 1 | 1 | 1 | 1 | Heuristic |
| DeepSeek V4 Pro (Peak) | DeepSeek | 3 | 3 | 3 | 3 | 2 | 2 | Heuristic |
| DeepSeek V4.1 Flash (Peak) | DeepSeek | 2 | 2 | 2 | 2 | 2 | 1 | Heuristic |
| DeepSeek V4.1 Flash (Off-Peak) | DeepSeek | 1 | 2 | 2 | 1 | 1 | 1 | Heuristic |

Groq GPT-OSS 120B, GPT-OSS 20B, and Qwen 3.8 27B retain unverified quality placements and are excluded from automatic recommendations pending task-specific evaluation. Retired Groq Llama IDs are also unavailable and unverified.

## Evidence and limits

The GPT-6.3 Astra, GPT-6.2 Sol, and Claude Opus 5.5 code placements are informed by the Artificial Analysis Intelligence Index v5.1, which includes separate coding evaluations as part of a broader composite. Claude Sonnet 5.5, Claude Haiku 5.5, and Gemini 3.8 Flash have coding-task results on Scale's SWE-Bench Pro V2 leaderboard. Harness, reasoning effort, and evaluation setup differ, so these results are not direct head-to-head equivalence tests. The implementation links the relevant source on each benchmark-informed code placement.

For other model/task pairs, comparable public results were not recorded in the catalogue review. Those placements are explicitly marked **heuristic**. Provider positioning and price are not used as proof of quality. Public benchmark coverage is incomplete for support chat, classification, summarisation, grounded RAG, and general agentic workflows.

Sources:

- [Artificial Analysis Intelligence Index v5.1 and methodology](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5-1)
- [Scale Labs SWE-Bench Pro V2 leaderboard](https://labs.scale.com/leaderboard/swe_bench_pro_public_v2?tab=full)
- [SWE-bench official benchmark and leaderboard](https://www.swebench.com/)
- [OpenAI GPT-6.3 Astra model description](https://developers.openai.com/api/docs/models/gpt-6.3-astra)

## Routing assumptions

The model engine filters routing candidates by the same task-specific minimum tier used for the main recommendation. If no small model clears that floor, routing is omitted. The default easy-request shares (classification 75%, summarisation 60%, chat 55%, RAG 45%, code 30%, agentic 20%) are scenario assumptions, not measured customer data. They are not production routing instructions. Evaluate a representative prompt set, safety requirements, latency, and escalation policy before using a real router.

## Recommendation policy

- Unknown model IDs and provider/model mismatches fail validation and calculation.
- A model below the selected task floor cannot be retained as a qualifying recommendation.
- If the current model is below the floor, the optimizer chooses the lowest-cost eligible catalogue model, even if it costs more, or reports **No qualifying alternative found.**
- If no alternative is eligible, the report preserves baseline cost and does not apply model, routing, cache, or batch savings.
- Benchmark-informed and heuristic placements both require validation on the user's workload. No tier implies equivalent quality.
