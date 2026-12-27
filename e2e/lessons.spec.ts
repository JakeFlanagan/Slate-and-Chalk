import { expect, test } from "@playwright/test";
import { signInOwner } from "./helpers";

test("make a lesson, try it, put it on a day, then change it", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/library/lessons");
  await page.getByRole("link", { name: /^Make (a|your first) lesson$/ }).first().click();
  await page.getByLabel("Lesson title").fill("Adding with apples");

  await page.getByRole("button", { name: "Save lesson" }).click();
  await expect(page.getByText("Add at least one activity.")).toBeVisible();

  const preview = page.getByRole("region", { name: "Preview" });
  await page.getByRole("button", { name: /^Choose one/ }).click();
  await page.getByLabel("Questions").fill("Which is bigger? | 3 | 7");
  await expect(page.getByText("needs a * after the right answer")).toBeVisible();
  await page.getByLabel("Questions").fill("Which is bigger? | 3 | 7*");
  await preview.getByRole("button", { name: "7", exact: true }).click();
  await expect(preview.getByRole("button", { name: "7", exact: true })).toHaveClass(/good/);

  await page.getByRole("button", { name: /^Number answers/ }).click();
  await page.getByLabel("Questions").fill("🍎 x 4\n2 + 3 = 5");
  await page.getByRole("button", { name: "Move Number answers up" }).click();

  await page.getByLabel("Curriculum objectives").fill("add subtract");
  await page.getByRole("button", { name: /maths, /i }).first().click();

  await page.getByRole("button", { name: "Save lesson" }).click();
  await expect(page.getByRole("heading", { name: "Adding with apples" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Number answers" }).first()).toContainText("1.");

  await page.getByRole("button", { name: "Add to this day" }).click();
  await expect(page).toHaveURL(/\/app\/teach\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Adding with apples").first()).toBeVisible();

  await page.goto("/app/library/lessons");
  await page.getByRole("link", { name: /Adding with apples/ }).click();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByLabel("Lesson title").fill("Adding with pears");
  await page.getByRole("button", { name: "Save lesson" }).click();
  await expect(page.getByRole("heading", { name: "Adding with pears" })).toBeVisible();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete this lesson" }).click();
  await expect(page.getByText("still in the plan")).toBeVisible();
});
