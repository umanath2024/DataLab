/**
 * CRITICAL ACCEPTANCE TEST
 * Admin logs in → creates a question → adds passage → creates table → adds
 * answer options → previews → publishes → student logs in → opens question →
 * interacts with table → answers → receives explanation → progress is saved.
 * (Mobile sync is verified by the same account reading the same RPCs; see
 * docs/testing.md for the device checklist.)
 *
 * Requires: E2E_BASE_URL, E2E_ADMIN_EMAIL/PASSWORD (admin role),
 * E2E_STUDENT_EMAIL/PASSWORD (confirmed student account).
 */
import { expect, test, type Page } from "@playwright/test";

const env = (k: string) => {
  const v = process.env[k];
  if (!v) test.skip(true, `${k} not set`);
  return v!;
};

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/dashboard/);
}

async function logout(page: Page) {
  await page.context().clearCookies();
  await page.goto("/");
}

test("admin authors and publishes; student answers and progress is saved", async ({ page }) => {
  const stamp = Date.now();
  const title = `E2E greenhouse ${stamp}`;

  // ---- admin authors a question
  await login(page, env("E2E_ADMIN_EMAIL"), env("E2E_ADMIN_PASSWORD"));
  await page.goto("/admin/questions/new");
  await page.getByLabel("Question title").fill(title);
  await page.getByPlaceholder(/Optional for table\/chart-only/).fill("A greenhouse grows three crops. A crop is profitable if it yields more than 50 kg.");
  // table: rename columns and enter rows
  const firstLabel = page.getByLabel("Column label").first();
  await firstLabel.fill("Crop");
  await page.getByLabel("Column label").nth(1).fill("Yield (kg)");
  await page.getByLabel("Row 1 Crop").fill("Basil");
  await page.getByLabel("Row 1 Yield (kg)").fill("42");
  await page.getByRole("button", { name: "+ Row" }).click();
  await page.getByLabel("Row 2 Crop").fill("Kale");
  await page.getByLabel("Row 2 Yield (kg)").fill("65");
  await page.getByLabel("Question text").fill("Based on the passage and the table, which crop is profitable?");
  await page.getByPlaceholder("Option A").fill("Basil");
  await page.getByPlaceholder("Option B").fill("Kale");
  await page.getByPlaceholder("Option C").fill("Both crops");
  await page.getByPlaceholder("Option D").fill("Neither crop");
  await page.getByLabel("Mark B correct").check();
  await page.getByPlaceholder("Why A is incorrect").fill("Basil yields 42 kg, not more than 50.");
  await page.getByPlaceholder("Why C is incorrect").fill("Basil is below 50 kg.");
  await page.getByPlaceholder("Why D is incorrect").fill("Kale yields 65 kg.");
  await page.getByLabel("Step-by-step solution").fill("Compare each yield with 50 kg: Basil 42 (no), Kale 65 (yes). Only Kale is profitable.");
  await expect(page.getByText("Question is complete and consistent")).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForURL(/\/admin\/questions\/[0-9a-f-]{36}/);

  // ---- preview exactly as students see it (desktop + mobile)
  await page.getByRole("tab", { name: "Student preview" }).click();
  await expect(page.getByText("Based on the passage and the table")).toBeVisible();
  await page.getByRole("button", { name: "mobile" }).click();
  await page.getByText("Kale", { exact: true }).last().click();
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByText("✓ Correct")).toBeVisible();

  // ---- workflow → publish
  await page.getByRole("tab", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await page.getByRole("button", { name: "Approve" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Status changed to Published")).toBeVisible();
  await logout(page);

  // ---- student answers
  await login(page, env("E2E_STUDENT_EMAIL"), env("E2E_STUDENT_PASSWORD"));
  await page.goto("/learn?topic=tables");
  await page.getByText(title).click();
  await page.getByRole("button", { name: /Yield \(kg\)/ }).click(); // sort the table
  await expect(page.locator("th[aria-sort='ascending']")).toBeVisible();
  await page.getByLabel(/Highlight row Kale/).check();
  await page.locator("label").filter({ hasText: "Kale" }).first().click();
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByText("✓ Correct")).toBeVisible();
  await expect(page.getByText("Why the other choices are incorrect")).toBeVisible();

  // ---- progress persisted server-side (fresh load, from the dashboard RPC)
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: new RegExp(title) }).first()).toBeVisible();
  await page.goto("/review");
  await expect(page.getByText(title)).toBeVisible();
});

test("students cannot reach the admin portal @responsive", async ({ page }) => {
  await login(page, env("E2E_STUDENT_EMAIL"), env("E2E_STUDENT_PASSWORD"));
  await page.goto("/admin");
  await expect(page.getByText("Content Studio is for staff")).toBeVisible();
});

test("signed-out users are redirected to login @responsive", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
});

test("landing page renders on phone and desktop @responsive", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Understand Data");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
});
