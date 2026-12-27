import { expect, test } from "@playwright/test";
import { signInOwner } from "./helpers";

test("a new parent is led from step to step", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Getting set up" })).toBeVisible();
  await expect(page.getByText("1 of 6 done.")).toBeVisible();
  const current = page.locator('li[aria-current="step"]');
  await expect(current).toContainText("Set the school year and holidays");
  await expect(page.getByRole("link", { name: "Plan your lessons" })).toHaveAttribute("href", "/app/plan/ready");
  await current.getByRole("link").click();

  const bar = page.getByRole("complementary", { name: "Getting set up" });
  await expect(bar).toContainText("step 2 of 6");
  await page.getByRole("button", { name: /^Add \d{4}-\d{2}$/ }).first().click();
  await expect(bar).toContainText("That's done. Next: Make a weekly timetable");
  await bar.getByRole("link", { name: "Make the timetable" }).click();
  await expect(page).toHaveURL(/\/app\/plan\/timetable$/);
  await expect(bar).toContainText("step 3 of 6");

  await page.goto("/app");
  await page.getByRole("button", { name: /hide the steps/ }).click();
  await expect(page.getByRole("heading", { name: "Getting set up" })).toHaveCount(0);
  await page.getByRole("button", { name: "Show the setup steps again" }).click();
  await expect(page.getByRole("heading", { name: "Getting set up" })).toBeVisible();

  // Leave no school year behind for the tests that follow.
  page.on("dialog", (d) => d.accept());
  await page.goto("/app/plan/year");
  await page.getByRole("button", { name: "Delete this year" }).click();
  await expect(page.getByRole("button", { name: "Delete this year" })).toHaveCount(0);
});

test("from a curriculum goal to a lesson for it", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/progress/curriculum?subject=maths");
  await page.getByRole("link", { name: "Make a lesson for this" }).click();
  await expect(page).toHaveURL(/objective=MA-Y1-01&subject=maths/);
  await expect(page.getByLabel("Subject")).toHaveValue("maths");
  await expect(page.getByLabel("Aim")).not.toHaveValue("");
  await expect(page.getByRole("button", { name: "Remove objective MA-Y1-01" })).toBeVisible();
  await page.getByRole("button", { name: "Start with these four steps" }).click();
  await expect(page.getByRole("button", { name: /^1\. Watch me/ })).toBeVisible();

  await page.goto("/app/library/lessons/new?objective=NOT-A-GOAL&subject=nonsense");
  await expect(page.getByText("That curriculum goal wasn't found.")).toBeVisible();
});

test("a form keeps what was typed and says what's wrong", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/records/reading");
  await page.getByLabel("Title").fill("   ");
  await page.getByLabel("Author (optional)").fill("A. Writer");
  await page.getByRole("button", { name: "Add to reading log" }).click();
  await expect(page.getByText("Type the book's title")).toBeVisible();
  await expect(page.getByLabel("Author (optional)")).toHaveValue("A. Writer");
});

test("a new unit opens straight away and takes a new lesson", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/plan/units");
  await page.getByLabel("What's the topic?").fill("Bridges");
  await page.getByRole("button", { name: "Create unit" }).click();
  await expect(page.getByRole("heading", { name: "Bridges" })).toBeVisible();
  await page.getByRole("link", { name: "Make a new lesson for this unit" }).click();
  await page.getByLabel("Lesson title").fill("Strong shapes");
  await page.getByRole("button", { name: /^Challenge/ }).click();
  await page.getByLabel("The challenge").fill("Build a bridge from paper that holds a toy car.");
  await page.getByRole("button", { name: "Save lesson" }).click();
  await expect(page).toHaveURL(/\/app\/plan\/units\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("link", { name: "Strong shapes" })).toBeVisible();
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete this unit" }).click();
  await expect(page).toHaveURL(/\/app\/plan\/units/);
});
