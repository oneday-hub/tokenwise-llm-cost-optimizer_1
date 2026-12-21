import { expect, test } from "@playwright/test";

test.describe("TokenWise core user journeys", () => {
  test("mobile navigation is accessible and closes after escape or navigation", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const trigger = page.getByRole("button", { name: "Open navigation menu" });
    await expect(trigger).toBeVisible();
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "Navigate TokenWise" });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("navigation", { name: "Mobile primary navigation" })
    ).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Calculator" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Results" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Methodology" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await dialog.getByRole("link", { name: "Calculator" }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\\/#optimizer$/);
  });

  test("starts empty and direct results navigation shows no sample report", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Your workload lines (0)" })).toBeVisible();
    await expect(page.locator("#requests-0")).toHaveCount(0);
    await expect(page.getByText("Current / mo", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Est. annual savings", { exact: true })).toHaveCount(0);
    await page.goto("/results");
    await expect(page.getByRole("heading", { name: "No workload to analyse yet." })).toBeVisible();
    await expect(page.getByText(/Current monthly spend/i)).toHaveCount(0);
  });
  test("new workload lines are blank and cannot calculate until required values are entered", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Add workload line" }).click();
    await expect(page.locator("#requests-0")).toHaveValue("");
    await expect(page.locator("#input-tok-0")).toHaveValue("");
    await expect(page.locator("#output-tok-0")).toHaveValue("");
    await expect(page.locator("#model-0")).toContainText("Select provider first");
    await page.locator("#provider-0").click();
    await page.getByRole("option", { name: "OpenAI" }).click();
    await expect(page.locator("#model-0")).toContainText("Select model");
    await page.getByRole("button", { name: /See full cost breakdown/i }).click();
    await expect(page).not.toHaveURL(/results/);
    await expect(page.getByText("Select a model")).toBeVisible();
    await expect(page.getByText("At least 1 request/month")).toBeVisible();
    await expect(page.getByText("At least 1 input token")).toBeVisible();
    await expect(page.getByText("Enter output tokens, or use 0 if there are none.")).toBeVisible();
  });
  test("reset clears the form and saved workload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Support bot/i }).first().click();
    await expect(page.locator("#requests-0")).toHaveValue("180000");
    await page.getByRole("button", { name: "Reset workload" }).click();
    await expect(page.getByRole("heading", { name: "Your workload lines (0)" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("tokenwise:workload:v1"))).toBeNull();
    await page.goto("/results");
    await expect(page.getByRole("heading", { name: "No workload to analyse yet." })).toBeVisible();
  });
  test("incomplete saved drafts cannot generate a report from the results route", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("tokenwise:workload:v1", JSON.stringify({
        lines: [{
          id: "incomplete", name: "", provider: "", modelId: "",
          requestsPerMonth: "", avgInputTokens: "", avgOutputTokens: "",
          taskType: "chat", qualityRequirement: "balanced",
          repeatedPrefixShare: 0, batchEligibleShare: 0
        }]
      }));
    });
    await page.goto("/results");
    await expect(page.getByRole("heading", { name: "No workload to analyse yet." })).toBeVisible();
    await expect(page.getByText(/Current monthly spend/i)).toHaveCount(0);
  });

  test("loads landing page, persists manual changes across reload, and renders results + shareable report", async ({
    page,
  }) => {
    await page.goto("/");

    // Hero & presets visible
    await expect(
      page.getByRole("heading", { name: /Stop overpaying frontier prices/i })
    ).toBeVisible();

    // Load the Support bot + ticket tagger preset
    await page.getByRole("button", { name: /Support bot \+ ticket tagger/i }).first().click();

    // Verify workload cards rendered and edit requests/mo
    const reqInput = page.locator("#requests-0");
    await expect(reqInput).toBeVisible();
    await reqInput.fill("220000");

    // Reload page and assert localStorage persistence preserved the edit
    await page.reload();
    await page.getByRole("tab", { name: /Manual builder/i }).click();
    await expect(page.locator("#requests-0")).toHaveValue("220000");

    // Navigate to full results breakdown
    await page.getByRole("button", { name: /See full cost breakdown/i }).click();
    await expect(page).toHaveURL(/\/results/);
    await expect(page.getByText(/Current monthly spend/i)).toBeVisible();
    await expect(page.getByText(/Monthly savings by lever/i)).toBeVisible();
    await expect(page.getByText(/Top 3 eligible models/i).first()).toBeVisible();

    // Toggle Meterline committed capacity discount
    const toggle = page.locator("#meterline-toggle");
    await toggle.click();
    await expect(page.getByText(/Optimised \+ Meterline/i)).toBeVisible();

    // Save report via post-results lead form (email & company name stripped on public URL)
    await page.fill("#lead-email", "e2e-test@example.com");
    await page.fill("#lead-company", "SecretTestCorpXYZ");
    await page.getByRole("button", { name: /Save report|Email my shareable/i }).click();

    await expect(page.getByText(/Your shareable report is live/i)).toBeVisible({
      timeout: 15_000,
    });

    // Open the public shareable report URL and verify PII is NOT leaked
    await page.getByRole("link", { name: /Open public report/i }).click();
    await expect(page).toHaveURL(/\/report\/[a-z0-9]+/i);
    await expect(page.getByText(/PII stripped/i)).toBeVisible();
    await expect(page.getByText("e2e-test@example.com")).toHaveCount(0);
    await expect(page.getByText("SecretTestCorpXYZ")).toHaveCount(0);
  });

  test("shows honest minimal-savings state for already-efficient stack", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Already-efficient stack/i }).click();
    await page.getByRole("button", { name: /See full cost breakdown/i }).click();

    await expect(page).toHaveURL(/\/results/);
    await expect(page.getByText(/Your stack is already efficient/i)).toBeVisible();
    await expect(page.getByText("Register interest in future price updates")).toBeVisible();
    await expect(
      page.getByText(/Automated price monitoring and notifications are not active yet/i)
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Register interest" })).toBeVisible();
    await expect(page.getByText(/Alert me on price drops|Price alerts enabled/i)).toHaveCount(0);
  });

  test("falls back gracefully when AI intake is invoked without an API key", async ({ page }) => {
    await page.goto("/");
    const textarea = page.locator("#plain-english-intake");
    await textarea.fill(
      "We run a support chatbot on GPT-4o with about 50k chats per month and a long system prompt."
    );
    await page.getByRole("button", { name: /Extract workload/i }).click();

    // Should show a clear fallback message rather than crashing (unless user has OPENAI_API_KEY configured)
    const fallbackAlert = page.getByRole("alert");
    const extractedOk = page.getByText(/Review extracted fields before calculating/i);
    await expect(fallbackAlert.or(extractedOk)).toBeVisible({ timeout: 15_000 });
  });
});
