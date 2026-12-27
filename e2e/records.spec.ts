import path from "node:path";
import { expect, test } from "@playwright/test";
import { signInOwner } from "./helpers";

test("library: the England curriculum is readable by subject", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/library");
  await expect(page.getByRole("heading", { name: /National Curriculum/ })).toBeVisible();
  await page.getByRole("navigation", { name: "Subjects" }).getByRole("link", { name: "Maths" }).click();
  await expect(page.getByText("MA-Y1-01")).toBeVisible();
  await page.getByRole("link", { name: "Lessons", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/library\/lessons/);
});

test("curriculum tracker: mark an objective secure", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/progress/curriculum");
  await page.getByRole("navigation", { name: "Subjects" }).getByRole("link", { name: /Maths/ }).click();
  await expect(page).toHaveURL(/subject=maths/);
  const first = page.getByRole("radiogroup").first();
  await expect(async () => {
    await first.getByRole("radio", { name: "Secure" }).click();
    await expect(first.getByRole("radio", { name: "Secure" })).toBeChecked({ timeout: 1000 });
  }).toPass();
  await expect(first.getByRole("radio", { name: "Secure" })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("radiogroup").first().getByRole("radio", { name: "Secure" })).toBeChecked();
  await page.goto("/app/progress");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("records: evidence, reading, trips, then the weekly log and its export", async ({ page }) => {
  test.setTimeout(90_000);
  await signInOwner(page);

  await page.goto("/app/records");
  await page.getByLabel("Photos or PDF").setInputFiles(path.join(process.cwd(), "e2e/fixtures/paper.png"));
  await page.getByLabel("What it is").fill("lizard story painting");
  await page.getByLabel("Subject", { exact: true }).selectOption("art");
  await page.getByRole("button", { name: "Add evidence" }).click();
  await expect(page.getByText("Added.")).toBeVisible();
  await expect(page.getByRole("img", { name: "lizard story painting" }).first()).toBeVisible();

  await page.goto("/app/records/reading");
  await page.getByLabel("Title").fill("The Town Musicians");
  await page.getByLabel("Author").fill("Brothers Grimm");
  await page.getByRole("button", { name: "Add to reading log" }).click();
  await expect(page.getByRole("cell", { name: /^The Town Musicians/ }).first()).toBeVisible();

  await page.goto("/app/records/activities");
  await page.getByLabel("What", { exact: true }).fill("Judo");
  await page.getByLabel("Kind").selectOption("club");
  await page.getByLabel("Minutes").fill("60");
  await page.getByRole("button", { name: "Add to log" }).click();
  await expect(page.locator("li", { hasText: "Judo" })).toBeVisible();

  await page.goto("/app/records/reports");
  const report = page.getByRole("article", { name: "Report" });
  await expect(report.getByText("The Town Musicians").first()).toBeVisible();
  await expect(report.getByText("Judo").first()).toBeVisible();
  await expect(report.getByRole("img", { name: "lizard story painting" }).first()).toBeVisible();

  await page.getByLabel("How the week went").fill("A good week. Reading is getting quicker.");
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(report.getByText("A good week. Reading is getting quicker.")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download the files (.zip)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/Week log - .*\.zip$/);

  await page.getByRole("link", { name: "Half-term review" }).click();
  await expect(page.getByRole("link", { name: "Download the files (.zip)" })).toBeVisible();
});
