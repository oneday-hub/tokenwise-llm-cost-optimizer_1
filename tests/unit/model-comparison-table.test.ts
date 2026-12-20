import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ModelComparisonTable } from "@/components/model-comparison-table";

describe("ModelComparisonTable", () => {
  it("shows a clear no-recommendation state when no model meets the quality floor", () => {
    const markup = renderToStaticMarkup(createElement(ModelComparisonTable, { options: [] }));
    expect(markup).toContain("No qualifying alternative found.");
    expect(markup).toContain("keeps the current cost");
  });
});
