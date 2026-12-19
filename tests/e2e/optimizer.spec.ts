import { expect, test } from "@playwright/test";

test.describe("TokenWise core user journeys", () => {
  test("loads landing page, persists manual changes across reload, and renders results + shareable report", async ({
    page,
  }) => {
    await page.goto("/");

    // Hero & presets visible
    await expect(
      page.getByRole("heading", { name: /Stop overpaying frontier prices/i })
    ).toBeVisible();

    // Load the Support bot + ticket tagger preset
    await page.getByRole("button", { name: /Support bot \+ ticket tagger/i }).click();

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
    await expect(page.getByText(/Tell me when prices drop/i)).toBeVisible();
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
