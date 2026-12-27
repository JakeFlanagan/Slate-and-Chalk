import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { signInOwner } from "./helpers";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const nextMonday = () => {
  const d = new Date();
  const s = iso(d);
  const wd = d.getUTCDay() || 7;
  return addDays(s, 8 - wd + 7); // a full week ahead, clear of today
};
const label = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const dayCard = (page: Page, date: string) => page.locator("section", { has: page.getByRole("heading", { name: label(date), exact: true }) });

test("planning a term: timetable, units, calendar, a day off", async ({ page }) => {
  test.setTimeout(120_000);
  await signInOwner(page);
  page.on("dialog", (d) => d.accept());
  const mon = nextMonday();
  const tue = addDays(mon, 1);

  await page.goto("/app/plan/timetable");
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Use the suggested week" }).click();
  await expect(page.getByRole("button", { name: /^Phonics, Monday 09:00 for 25 minutes/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^History, Tuesday 11:20/ })).toBeVisible();
  const coverage = page.locator("section", { has: page.getByRole("heading", { name: "Coverage" }) });
  await expect(coverage.getByText("Every essential and recommended subject has a slot.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^RE, Friday 11:20/ })).toBeVisible();

  await page.goto("/app/plan/import");
  await page.getByLabel("Lesson file").setInputFiles(path.join(process.cwd(), "public/templates/lessons-template.csv"));
  await page.getByLabel("Start from").fill(mon);
  await page.getByRole("button", { name: "Load lessons" }).click();
  await expect(page.getByText("5 lessons added and planned into the calendar.")).toBeVisible();

  await page.goto(`/app/plan?week=${mon}`);
  await expect(dayCard(page, mon).getByText("Counting to 20")).toBeVisible();
  await expect(dayCard(page, tue).getByText("Toys I play with now")).toBeVisible();
  await expect(dayCard(page, addDays(mon, 7 + 1)).getByText("Toys from long ago")).toHaveCount(0); // that's in week 2 view

  await dayCard(page, tue).getByRole("button", { name: "Day off" }).click();
  await expect(dayCard(page, tue).getByText("Day off")).toBeVisible();
  await expect(dayCard(page, tue).getByText("Toys I play with now")).toHaveCount(0);
  await page.goto(`/app/plan?week=${addDays(mon, 7)}`);
  await expect(dayCard(page, addDays(tue, 7)).getByText("Toys I play with now")).toBeVisible();
  await page.goto(`/app/plan?week=${mon}`);
  await dayCard(page, tue).getByRole("button", { name: "Back on" }).click();
  await expect(dayCard(page, tue).getByText("Toys I play with now")).toBeVisible();

  await page.goto("/app/plan/units");
  await page.getByRole("link", { name: /Toys past and present/ }).click();
  await expect(page.getByText(/0 of 3 done/)).toBeVisible();
  await page.goto("/app/subjects");
  await expect(page.getByRole("heading", { name: "Essential" })).toBeVisible();
  const re = page.locator("li", { has: page.getByText("RE", { exact: true }) });
  await expect(re).toContainText("outside the National Curriculum");
  await page.getByRole("link", { name: /History/ }).click();
  await expect(page.getByRole("heading", { name: "History: Robin" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ask a grown-up" })).toBeVisible();

  await page.goto("/app/plan/year");
  await page.getByRole("button", { name: /^Add \d{4}-\d{2}$/ }).first().click();
  await expect(page.locator('input[name^="name:"]').first()).toHaveValue("Autumn 1");

  await page.goto("/app");
  await expect(page.getByRole("listitem").filter({ hasText: "Make a weekly timetable" })).toContainText("(done)");
});
