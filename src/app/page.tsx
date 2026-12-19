import { ShieldCheck, Calculator, Layers, Sparkles, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { WorkloadForm } from "@/components/workload-form";
import { LEVER_ORDER_EXPLANATION } from "@/lib/cost-engine";
import { ALL_PROVIDER_IDS, MODEL_CATALOG, PROVIDER_META } from "@/lib/pricing";

const FAQ_ITEMS = [
  {
    question: "Is my data stored?",
    answer:
      "Nothing is saved on our servers while you explore or calculate. Your workload stays in browser localStorage unless you explicitly enter your email to generate a shareable link—and even then, public report URLs strip your email and company name automatically.",
  },
  {
    question: "How accurate is this?",
    answer:
      "Every price comes directly from official provider pricing pages checked on 2026-12-19, and every calculation is deterministic TypeScript math. Real production bills still vary with cache hit rates, long-context tiers, and retry volume, so treat this as a transparent directional audit before running a 50-prompt eval.",
  },
  {
    question: "Where is AI actually used in TokenWise?",
    answer:
      "Only in one place: converting your plain-English workload description into structured fields for your review. Cost math, model selection, caching, batch, and routing calculations never touch an LLM.",
  },
  {
    question: "What happens if AI intake fails or hits its daily cap?",
    answer:
      "TokenWise caps daily AI intake spend at $5/day and enforces IP rate limiting. If the key is missing, rate-limited, times out, or returns invalid JSON, nothing breaks and nothing is estimated—you fall straight back to the manual form with a clear message.",
  },
  {
    question: "How does Meterline's 20% committed capacity discount work?",
    answer:
      "Meterline sells committed-use API capacity at an assumed flat 20% off list price and runs a routing gateway. We always show list-price self-serve savings first, and keep Meterline's 20% discount as a separate toggle so you can audit both figures honestly.",
  },
];

export default function HomePage() {
  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="hero-grid border-b border-border/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pt-16 sm:pb-14">
          <div className="mx-auto max-w-3xl text-center space-y-5">
            <Badge variant="savings" className="mx-auto">
              Free · No login required · Zero double-counting
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-[54px] leading-[1.08]">
              Stop overpaying frontier prices for routine LLM calls.
            </h1>
            <p className="mx-auto max-w-2xl text-base text-slate-600 sm:text-lg leading-relaxed">
              Describe your AI workload and get an instant, deterministic breakdown across six providers—covering right-sizing, prompt caching, batch pricing, and smart routing.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                {MODEL_CATALOG.length} models · {ALL_PROVIDER_IDS.length} providers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calculator className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                100% deterministic cost math
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Email asked only after results
              </span>
            </div>
          </div>

          {/* Provider pill strip */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {ALL_PROVIDER_IDS.map((pid) => (
              <span
                key={pid}
                className="rounded-full border border-border bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
              >
                {PROVIDER_META[pid].label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Main Interactive Optimizer */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <WorkloadForm />
      </section>

      {/* Methodology Section */}
      <section id="methodology" className="mx-auto max-w-6xl scroll-mt-24 px-4 sm:px-6">
        <div className="space-y-2 max-w-2xl mb-8">
          <Badge variant="outline">Methodology</Badge>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Why engineers actually trust these numbers
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Most LLM calculators add caching, batch, and downgrade percentages together and claim 94% savings that vanish in production. TokenWise applies each lever sequentially on remaining spend.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 mb-6">
          <Card>
            <CardContent className="p-5 space-y-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-sm font-bold text-foreground">Strict waterfall order</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Caching savings are computed on the <em>post-downgrade</em> model&apos;s real read/write pricing—never on the expensive model we just told you to leave.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-sm font-bold text-foreground">AI kept out of the math</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                OpenAI only parses plain-English text into editable JSON fields marked &ldquo;Inferred.&rdquo; Every dollar figure runs in tested, deterministic TypeScript.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-sm font-bold text-foreground">Honest when you&apos;re already lean</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                If your stack saves under $50/month, TokenWise tells you plainly instead of inventing fake savings—and offers price-drop alerts instead.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="rounded-xl border border-border bg-white p-5 sm:p-6">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
            Exact lever application order
          </h3>
          <ol className="grid grid-cols-1 gap-3 text-xs text-slate-700 sm:grid-cols-2 lg:grid-cols-5">
            {LEVER_ORDER_EXPLANATION.map((step, i) => (
              <li
                key={i}
                className="rounded-lg bg-slate-50 border border-border/70 p-3.5 leading-relaxed"
              >
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Mocked Social Proof Block (explicitly labeled per spec) */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl border border-border bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Built for engineering leads watching API spend climb
            </h2>
            <Badge variant="secondary" className="text-[11px]">
              Illustrative examples (mocked)
            </Badge>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                quote:
                  "We realized 65% of our nightly tagging job was hitting a frontier chat model with zero batching. Seeing the waterfall step-down got finance sign-off in one afternoon.",
                author: "Example CTO · Series A SaaS",
                stat: "-$4,200/mo identified",
              },
              {
                quote:
                  "The fact that it refuses to double-count prompt caching on a model it already swapped out is why I actually shared the link in Slack.",
                author: "Example Staff Engineer · DevTools",
                stat: "Zero fake savings",
              },
              {
                quote:
                  "Our support bot runs with a massive system prompt. Pairing cache hits with routing cut our unit cost per ticket by more than half.",
                author: "Example Head of AI · Support Ops",
                stat: "-58% list-price spend",
              },
            ].map((item, idx) => (
              <div key={idx} className="rounded-xl border border-border/80 bg-slate-50/70 p-5 flex flex-col justify-between gap-4">
                <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{item.quote}&rdquo;</p>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">{item.author}</span>
                  <span className="font-mono font-semibold text-emerald-700">{item.stat}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="mx-auto max-w-4xl scroll-mt-24 px-4 sm:px-6">
        <div className="text-center space-y-2 mb-8">
          <Badge variant="outline">FAQ</Badge>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Common questions
          </h2>
        </div>

        <div className="divide-y divide-border rounded-xl border border-border bg-white">
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground focus-visible:outline-none">
                <span>{item.question}</span>
                <span className="text-slate-400 transition-transform group-open:rotate-45 text-lg leading-none">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed pr-6">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
