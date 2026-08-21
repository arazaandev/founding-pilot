import { expect, test } from "@playwright/test";

import { FICTIONAL_DEVELOPMENT_NOTICE } from "../../lib/opportunity-review/contracts";
import { HARBORLINE_OPPORTUNITY_ID } from "../../lib/opportunity-review/fixture";

const adminPassword = process.env.ADMIN_PASSWORD || "stage2-browser-test-only";
const persistentTestOpportunityId = process.env.STAGE2_E2E_OPPORTUNITY_ID;
const persistenceEnabled =
  process.env.STAGE2_E2E_USE_TEST_DB === "true" && Boolean(persistentTestOpportunityId);

async function login(page: import("@playwright/test").Page) {
  const response = await page.context().request.post("/api/admin/login", {
    data: { password: adminPassword },
  });
  expect(response.ok()).toBe(true);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin$/);
}

async function expectNoHorizontalOverflow(page: import("@playwright/test").Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
}

test("unauthenticated opportunity pages redirect to admin login", async ({ page }) => {
  await page.goto("/admin/opportunities");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto(`/admin/opportunities/${HARBORLINE_OPPORTUNITY_ID}`);
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test("authenticated queue shows the fictional read-only development boundary", async ({ page }) => {
  await login(page);
  await page.goto("/admin/opportunities");

  await expect(page.getByRole("heading", { level: 1, name: "Opportunity queue" })).toBeVisible();
  await expect(page.getByText(FICTIONAL_DEVELOPMENT_NOTICE, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Harborline Manufacturing" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Commercial potential" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Evidence confidence" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("opportunity detail preserves evidence, uncertainty, audit, and disabled review state", async ({
  page,
}) => {
  await login(page);
  await page.goto(`/admin/opportunities/${HARBORLINE_OPPORTUNITY_ID}`);

  await expect(
    page.getByRole("heading", { level: 1, name: "Harborline Manufacturing" }),
  ).toBeVisible();
  await expect(page.getByText(FICTIONAL_DEVELOPMENT_NOTICE, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Evidence and provenance" })).toBeVisible();
  await expect(page.getByText("Contradictory evidence:")).toHaveCount(2);
  await expect(page.getByText("Whether an approved modernization project exists")).toBeVisible();
  await expect(page.getByText("The vacancies may be routine replacement hiring")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Human reviews and audit events" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save human review" })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Contact/i })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test("mobile queue and detail remain within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto("/admin/opportunities");
  await expect(page.getByRole("heading", { level: 1, name: "Opportunity queue" })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto(`/admin/opportunities/${HARBORLINE_OPPORTUNITY_ID}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Harborline Manufacturing" }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("configured test database validates and persists a human review", async ({ page }) => {
  test.skip(
    !persistenceEnabled,
    "Requires STAGE2_E2E_USE_TEST_DB=true and a seeded STAGE2_E2E_OPPORTUNITY_ID.",
  );

  await login(page);
  await page.goto(`/admin/opportunities/${persistentTestOpportunityId}`);
  await page.getByLabel("Reviewer").fill("browser-test-reviewer");
  await page.getByLabel("Decision", { exact: true }).selectOption("approve");
  await page
    .getByLabel("Decision rationale")
    .fill("The test review preserves evidence and requires verification before any approach.");
  await page.getByLabel("Commercial potential").selectOption("high");
  await page.getByLabel("Evidence confidence").selectOption("low");
  await page.getByLabel("Recommended action").selectOption("contact_now");
  await page.getByRole("button", { name: "Save human review" }).click();
  await expect(
    page.getByText("Low evidence confidence cannot support contact now.").first(),
  ).toBeVisible();

  await page.getByLabel("Evidence confidence").selectOption("medium");
  await page.getByLabel("Recommended action").selectOption("verify_first");
  await page.getByRole("button", { name: "Save human review" }).click();
  await expect(page.getByText("Review saved with a new audit event.")).toBeVisible();
  await expect(page.getByText(/browser-test-reviewer/).first()).toBeVisible();
});
