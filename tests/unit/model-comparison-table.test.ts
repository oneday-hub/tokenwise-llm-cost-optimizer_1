import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ModelComparisonTable } from "@/components/model-comparison-table";
import { optimizeWorkloadLine } from "@/lib/cost-engine";

describe("ModelComparisonTable", () => {
  it("shows a clear no-recommendation state when no model meets the quality floor", () => {
    const markup = renderToStaticMarkup(createElement(ModelComparisonTable, { options: [] }));
    expect(markup).toContain("No qualifying alternative found.");
    expect(markup).toContain("does not invent a model recommendation");
  });

  it("labels missing evidence on older report snapshots as not recorded", () => {
    const result = optimizeWorkloadLine({
      id: "legacy-evidence",
      name: "Support chat",
      provider: "openai",
      modelId: "gpt-4o",
      requestsPerMonth: 10_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    });
    const legacyOptions = result.topThreeOptions.map((option) => ({
      ...option,
      qualityEvidence: undefined,
    }));
    const markup = renderToStaticMarkup(
      createElement(ModelComparisonTable, { options: legacyOptions })
    );
    expect(markup).toContain("Not recorded");
    expect(markup).not.toContain(">Heuristic</span>");
  });
});
