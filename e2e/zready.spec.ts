import { expect, test } from "@playwright/test";
import { signInOwner } from "./helpers";

test("a ready-made year is looked at, used and taken out", async ({ page }) => {
  test.setTimeout(90_000);
  await signInOwner(page);
  page.on("dialog", (d) => d.accept());
  await page.goto("/app/plan/ready?year=year-1");
  for (const name of ["Essentials", "Recommended", "Advanced"]) await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Look at Essentials" }).click();
  await page.locator("summary").filter({ hasText: "Phonics" }).click();
  await expect(page.getByText("from week 1").first()).toBeVisible();

  const waiting = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download it as a spreadsheet" }).click();
  expect((await waiting).suggestedFilename()).toBe("Year 1 - Essentials.xlsx");

  await page.getByRole("button", { name: /^Use this plan for/ }).click();
  await expect(page.getByText(/^\d+ lessons added\./)).toBeVisible({ timeout: 30_000 });
  const using = page.getByRole("heading", { name: /is using Year 1: Essentials/ });
  await expect(using).toBeVisible();

  await page.goto("/app/library/lessons");
  await expect(page.getByText(/^Showing 60 of \d+/)).toBeVisible();
  await page.getByLabel("Find a lesson").fill("counting to 10");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await expect(page.getByRole("link", { name: /How many are there\?/ })).toBeVisible();
  await page.getByLabel("Find a lesson").fill("zzzz");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await expect(page.getByText('No lessons match "zzzz".')).toBeVisible();

  await page.goto("/app/plan/ready?year=year-1");
  await page.getByRole("button", { name: "Take it out" }).click();
  await expect(using).toBeHidden();
});
