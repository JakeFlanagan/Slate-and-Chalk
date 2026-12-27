import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { signInOwner } from "../e2e/helpers";

const publish = (page: Page, name: string) => page.screenshot({ path: `public/screens/${name}.jpg`, type: "jpeg", quality: 85 });
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const keep = (page: Page, name: string, fullPage = true) => page.screenshot({ path: `test-results/screens/${name}.png`, fullPage });

test("take the pictures", async ({ browser }) => {
  test.setTimeout(120_000);
  const size = { width: 1280, height: 800 };
  const t = await (await browser.newContext({ viewport: size })).newPage();
  const c = await (await browser.newContext({ viewport: size })).newPage();
  await signInOwner(t);

  await t.goto("/app/plan/year");
  await t.getByRole("button", { name: /^Add \d{4}-\d{2}$/ }).first().click();
  await expect(t.locator('input[name^="name:"]').first()).toHaveValue("Autumn 1");
  await t.goto("/app/plan/timetable");
  t.on("dialog", (d) => d.accept());
  await t.getByRole("button", { name: /^Use the .* week$/ }).click();
  await expect(t.getByRole("button", { name: /^Story time, Monday/ })).toBeVisible();
  await publish(t, "plan");
  await t.goto("/app/plan/import");
  await t.getByLabel("Lesson file").setInputFiles(path.join(process.cwd(), "public/templates/lessons-template.csv"));
  await t.getByLabel("Start from").fill(day(1));
  await t.getByRole("button", { name: "Load lessons" }).click();
  await expect(t.getByText(/added and/)).toBeVisible();

  await t.goto("/app/teach");
  await t.getByLabel("Lesson file").setInputFiles(path.join(process.cwd(), "packs/examples/2026-10-02-home-day.json"));
  await t.getByLabel("Date").fill(day(0));
  await t.getByRole("button", { name: "Load lessons" }).click();
  await expect(t).toHaveURL(/\/app\/teach\/[0-9a-f-]{36}$/);
  const teachUrl = t.url();
  await t.goto("/app/teach");
  await t.getByRole("button", { name: "Pair a screen for Robin" }).click();
  const code = (await t.locator("p.font-mono").textContent())!.trim();
  await c.goto("/child");
  await c.getByLabel("Code").fill(code);
  await c.getByRole("button", { name: "Pair this screen" }).click();
  await expect(c.getByRole("dialog")).toBeVisible();
  await keep(c, "child-checkin", false);
  await c.getByRole("button", { name: "Ready to go" }).click();
  await t.goto(teachUrl);
  await c.getByRole("button", { name: "Spell it" }).click();
  for (const [i, sound] of ["s", "t", "ay"].entries()) await c.getByLabel(`Word 1, sound ${i + 1}`).fill(sound);
  await c.getByRole("button", { name: "Check" }).first().click();
  await expect(t.getByText("first go").first()).toBeVisible();
  await c.getByLabel("Word 2, sound 1").fill("f");
  await c.waitForTimeout(500);
  await publish(c, "child");
  const words = t.locator("section", { has: t.getByRole("heading", { name: "Words to sound out" }) });
  await words.getByRole("button", { name: "night: right" }).click();
  await expect(words.getByText("first go").first()).toBeVisible();
  const sounds = t.locator("section", { has: t.getByRole("heading", { name: "Quick sounds" }) });
  for (const card of [words, sounds]) {
    const right = await card.getByRole("button", { name: /: right$/ }).all();
    const wrong = await card.getByRole("button", { name: /: (wrong|not yet|not right)$/ }).all();
    for (const [i, b] of right.entries()) await (i % 3 === 2 && wrong[i] ? wrong[i] : b).click();
  }
  await t.evaluate(() => scrollTo(0, 0));
  await publish(t, "teach");

  await t.goto("/app/library/lessons/new");
  await t.getByLabel("Lesson title").fill("Adding with apples");
  await t.getByRole("button", { name: /^Number answers/ }).click();
  await t.getByLabel("Questions").fill("🍎 x 4\n2 + 3 = 5\n4 + 4 = 8");
  await t.getByLabel("Questions").blur();
  await t.evaluate(() => scrollTo(0, document.querySelector("#main")!.scrollHeight * 0.3));
  await t.waitForTimeout(400);
  await publish(t, "builder");
  await keep(t, "builder");

  await t.goto("/app/progress");
  await publish(t, "progress");
  await t.goto("/app/guide");
  await publish(t, "guide");
  await t.goto("/app/plan/ready?year=year-1&level=recommended");
  await publish(t, "plans");
  await t.goto("/app/plan/pack");
  await publish(t, "pack");

  for (const [url, name] of [
    ["/app", "today"],
    ["/app/plan", "calendar"],
    ["/app/subjects", "subjects"],
    ["/app/progress/curriculum", "tracker"],
    ["/app/library?subject=maths", "library"],
    ["/app/records/reports", "weekly-log"],
    ["/app/guide/the-law", "guide-law"],
    ["/app/guide/letters", "letters"],
    ["/app/compliance", "compliance"],
    ["/app/settings", "settings"],
    ["/app/settings/account", "account"],
    ["/app/settings/history", "history"],
    ["/app/settings/delete", "export-delete"],
  ]) {
    await t.goto(url);
    await keep(t, name);
  }
  await t.setViewportSize({ width: 390, height: 844 });
  for (const [url, name] of [["/app", "today"], ["/app/library/lessons/new", "builder"], ["/app/settings", "settings"], [teachUrl, "teach"]]) {
    await t.goto(url);
    await keep(t, `phone-${name}`, false);
  }
  await t.setViewportSize(size);

  for (const theme of ["paper_crayon", "garden_path", "chalkboard"]) {
    await t.goto("/app/settings");
    await t.locator(`label:has(input[name="theme"][value="${theme}"])`).first().click();
    await t.getByRole("button", { name: "Save household" }).click();
    await expect(t.getByText("Saved.").first()).toBeVisible();
    await t.goto("/app");
    await keep(t, `today-${theme}`, false);
  }
});
