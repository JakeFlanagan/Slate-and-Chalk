import path from "node:path";
import { expect, test } from "@playwright/test";
import { signInOwner } from "./helpers";

test("teacher and child screens stay in step", async ({ browser }) => {
  test.setTimeout(120_000);
  const teacherCtx = await browser.newContext();
  const childCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const t = await teacherCtx.newPage();
  const c = await childCtx.newPage();

  await signInOwner(t);

  await t.goto("/app/teach");
  await t.getByLabel("Lesson file").setInputFiles(path.join(process.cwd(), "packs/examples/2026-10-02-home-day.json"));
  await t.getByLabel("Date").fill("2026-10-02");
  await t.getByRole("button", { name: "Load lessons" }).click();
  await expect(t).toHaveURL(/\/app\/teach\/[0-9a-f-]{36}$/);
  const teachUrl = t.url();
  await expect(t.getByRole("heading", { name: "Robin's day" })).toBeVisible();

  await t.goto("/app/teach");
  await t.getByRole("button", { name: "Pair a screen for Robin" }).click();
  const code = (await t.locator("p.font-mono").textContent())!.trim();
  expect(code).toMatch(/^\d{6}$/);
  await c.goto("/child");
  await c.getByLabel("Code").fill(code);
  await c.getByLabel("Name this screen (optional)").fill("Robin's laptop");
  await c.getByRole("button", { name: "Pair this screen" }).click();

  await expect(c.getByRole("dialog")).toContainText("How are you feeling?");
  await t.goto(teachUrl);
  await expect(t.getByText("Live", { exact: true })).toBeVisible();
  await expect(t.getByText("Not checked in yet")).toBeVisible();
  await c.getByRole("button", { name: "Ready to go" }).click();
  await expect(t.getByText("Check-in: Ready")).toBeVisible();

  await c.getByRole("button", { name: "Spell it" }).click();
  await c.getByLabel("Word 1, sound 1").fill("s");
  await c.getByLabel("Word 1, sound 2").fill("t");
  await c.getByLabel("Word 1, sound 3").fill("ay");
  await c.getByRole("button", { name: "Check" }).first().click();
  const spellCard = t.locator("section", { has: t.getByRole("heading", { name: "Spell it" }) });
  await expect(spellCard.getByText("first go")).toBeVisible();
  await expect(spellCard.getByText("Robin is here")).toBeVisible();

  const words = t.locator("section", { has: t.getByRole("heading", { name: "Words to sound out" }) });
  await words.getByRole("button", { name: "night: right" }).click();
  await expect(words.locator("li", { hasText: "night" }).getByText("first go")).toBeVisible();

  const markAs = async (card: typeof words, label: string) => {
    await card.getByRole("button", { name: /^(Mark|✓ Done|Done|Partly done|Skipped)/ }).click();
    await t.getByRole("menuitem", { name: new RegExp(`^${label}`) }).click();
  };
  await markAs(words, "Done");
  await c.getByRole("button", { name: "Words to sound out" }).click();
  await expect(c.getByText("Done!")).toBeVisible();
  await markAs(words, "Skipped");
  await expect(c.getByText("Skipped today")).toBeVisible();
  await markAs(words, "Clear mark");
  await expect(c.getByText("Skipped today")).toHaveCount(0);
  await expect(c.getByText("Done!")).toBeVisible();
  await markAs(words, "Clear mark");
  await expect(c.getByText("Done!")).toHaveCount(0);
  await markAs(words, "Done");
  await expect(c.getByText("Done!")).toBeVisible();

  const dictation = t.locator("section", { has: t.getByRole("heading", { name: "Hold a sentence" }) });
  await dictation.getByLabel("What Robin wrote").fill("I can see free sheep");
  await dictation.getByRole("button", { name: "Save" }).click();
  await expect(dictation.getByText("three → free")).toBeVisible();
  await expect(dictation.getByText("no full stop")).toBeVisible();

  await t.getByRole("button", { name: /^Maths/ }).click();
  await t.getByRole("button", { name: "Put this on Robin's screen" }).click();
  await expect(c.getByRole("heading", { name: "Count them" })).toBeVisible();

  const apples = c.locator("div.rounded-2xl", { has: c.getByRole("img", { name: "9 to count" }) });
  await apples.getByRole("button", { name: "8", exact: true }).click();
  await expect(apples.getByText("try again")).toBeVisible();
  await apples.getByRole("button", { name: "9", exact: true }).click();
  await expect(apples.getByRole("button", { name: "9", exact: true })).toHaveCount(0);
  const countCard = t.locator("section", { has: t.getByRole("heading", { name: "Count them" }) });
  await expect(countCard.getByText("said 8, then right")).toBeVisible();

  await t.getByRole("button", { name: /^Writing/ }).click();
  await t.getByRole("button", { name: "Put this on Robin's screen" }).click();
  await c.getByRole("button", { name: "Pick two things to change" }).click();
  await c.getByRole("button", { name: /The weather/ }).click();
  await c.getByLabel("The weather. In my story it is ...").fill("Always sunny");
  const pick = t.locator("section", { has: t.getByRole("heading", { name: "Pick two things to change" }) });
  await expect(pick.getByLabel("The weather. In my story it is ...")).toHaveValue("Always sunny");
  await c.reload();
  await expect(c.getByLabel("The weather. In my story it is ...")).toHaveValue("Always sunny");
  const draw = t.locator("section", { has: t.getByRole("heading", { name: "Draw your new story" }) });
  const [chooser] = await Promise.all([t.waitForEvent("filechooser"), draw.getByRole("button", { name: "Photo: The new bit" }).click()]);
  await chooser.setFiles(path.join(process.cwd(), "e2e/fixtures/paper.png"));
  await expect(draw.getByRole("img", { name: "Photo: The new bit" })).toBeVisible();
  await c.getByRole("button", { name: "Draw your new story" }).click();
  await expect(c.getByText("Draw on paper with your pencils and crayons.")).toBeVisible();
  await expect(c.locator("li", { hasText: "The new bit" }).getByText("done")).toBeVisible();
  await expect(c.locator("canvas")).toHaveCount(0);

  await t.getByRole("button", { name: /^Maths/ }).click();
  await t.getByRole("button", { name: "Put this on Robin's screen" }).click();

  await childCtx.setOffline(true);
  await c.locator("div.rounded-2xl", { has: c.getByRole("img", { name: "4 to count" }) }).getByRole("button", { name: "3", exact: true }).click();
  await expect(c.getByText("That didn't save. Check the Wi-Fi and try again.")).toBeVisible();
  await childCtx.setOffline(false);

  await c.reload();
  await expect(c.getByRole("heading", { name: "Count them" })).toBeVisible();
  await expect(c.locator("div.rounded-2xl", { has: c.getByRole("img", { name: "9 to count" }) }).getByRole("button", { name: "9", exact: true })).toHaveCount(0);

  await c.getByRole("button", { name: "Challenge" }).click();
  await c.getByRole("button", { name: "I did it!" }).click();
  await c.getByRole("button", { name: "I've finished!" }).click();
  await c.getByRole("button", { name: "Ready to go" }).click();
  await expect(t.getByRole("button", { name: /^Maths.*finished/ })).toBeVisible();
  await expect(c.getByRole("heading", { name: "You're finished!" })).toHaveCount(0);

  for (const subject of ["Phonics", "Writing", "History"]) {
    await t.getByRole("button", { name: new RegExp(`^${subject}`) }).click();
    await t.getByRole("button", { name: "Mark lesson finished" }).click();
    await expect(t.getByRole("button", { name: new RegExp(`^${subject}.*finished`) })).toBeVisible();
  }
  await expect(c.getByRole("heading", { name: "You're finished!" })).toBeVisible();
  await expect(c.getByText(/\d+ stars?/).first()).toBeVisible();
  await c.getByRole("button", { name: "Look back at my work" }).click();
  await expect(c.getByRole("heading", { name: "You're finished!" })).toHaveCount(0);

  await teacherCtx.close();
  await childCtx.close();
});

test("a screen without a pairing sees only the pairing form", async ({ page }) => {
  await page.goto("/child");
  await expect(page.getByRole("heading", { name: "Set up this screen" })).toBeVisible();
  const res = await page.request.post("/api/pair", { data: { code: "123456" }, headers: { Origin: new URL(page.url()).origin } });
  expect(res.status()).toBe(400);
});
