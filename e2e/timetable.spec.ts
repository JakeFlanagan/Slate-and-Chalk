import { expect, test, type Locator, type Page } from "@playwright/test";
import { signInOwner } from "./helpers";

const PPM = 1.6; // must match the editor
const FROM = 8 * 60; // an empty week starts at 08:00, and an hour before 09:00 once Phonics is there

async function box(l: Locator) {
  await expect(l).toBeVisible();
  let b: Awaited<ReturnType<Locator["boundingBox"]>> = null;
  await expect.poll(async () => (b = await l.boundingBox()) !== null).toBe(true);
  return b!;
}

async function column(page: Page, day: string) {
  return box(page.locator('[class*="border-l"][style*="repeating-linear-gradient"]').nth(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].indexOf(day)));
}

async function dragTo(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y + 10, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

test("building a week by dragging blocks", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 2000 });
  await signInOwner(page);

  await page.goto("/app/settings");
  const add = page.locator("form", { has: page.getByRole("button", { name: "Add child" }) });
  await add.getByLabel("Name").fill("Dora");
  await add.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByText("Dora added.")).toBeVisible();
  await page.goto("/app/plan/timetable");
  await page.getByRole("link", { name: "Dora" }).click();
  await expect(page.getByRole("button", { name: "Use the suggested week" })).toBeVisible();

  const phonics = page.getByRole("button", { name: "Phonics, 25 minutes. Place on the timetable" });
  const pb = await box(phonics);
  let mon = await column(page, "Monday");
  await dragTo(page, { x: pb.x + 10, y: pb.y + pb.height / 2 }, { x: mon.x + mon.width / 2, y: mon.y + (9 * 60 - FROM) * PPM + 5 * PPM });
  const block = page.getByRole("button", { name: /^Phonics, Monday 09:00 for 25 minutes/ });
  await expect(block).toBeVisible();

  await expect(page.locator("[data-pending]")).toHaveCount(0);
  let bb = await box(block);
  const tue = await column(page, "Tuesday");
  await dragTo(page, { x: bb.x + 20, y: bb.y + 5 * PPM }, { x: tue.x + tue.width / 2, y: tue.y + (10 * 60 - FROM) * PPM + 5 * PPM });
  const moved = page.getByRole("button", { name: /^Phonics, Tuesday 10:00 for 25 minutes/ });
  await expect(moved).toBeVisible();

  bb = await box(moved);
  await dragTo(page, { x: bb.x + bb.width / 2, y: bb.y + bb.height - 2 }, { x: bb.x + bb.width / 2, y: tue.y + (10 * 60 + 35 - FROM) * PPM });
  await expect(page.getByRole("button", { name: /^Phonics, Tuesday 10:00 for 35 minutes/ })).toBeVisible();

  const snack = page.getByRole("button", { name: /^Snack and outside play, 25 minutes/ });
  const sb = await box(snack);
  await dragTo(page, { x: sb.x + 10, y: sb.y + sb.height / 2 }, { x: tue.x + tue.width / 2, y: tue.y + (10 * 60 + 10 - FROM) * PPM + 5 * PPM });
  await expect(page.getByText(/overlaps Phonics/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Snack and outside play, Tuesday/ })).toHaveCount(0);

  await page.getByRole("button", { name: /^Phonics, Tuesday 10:00/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Minutes").fill("30");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: /^Phonics, Tuesday 10:00 for 30 minutes/ })).toBeVisible();

  const copy = page.locator("form", { has: page.getByRole("heading", { name: "Copy a day" }) });
  await copy.getByLabel("Copy").selectOption("2");
  await copy.getByLabel("Wed", { exact: true }).check();
  await copy.getByLabel("Thu", { exact: true }).check();
  await copy.getByRole("button", { name: "Copy" }).click();
  await expect(page.getByRole("button", { name: /^Phonics, Wednesday 10:00/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Phonics, Thursday 10:00/ })).toBeVisible();

  await page.getByRole("button", { name: "Make a new block" }).click();
  const make = page.getByRole("dialog");
  await make.getByLabel("Name").fill("Phonics (RWI)");
  await make.getByLabel("Minutes").fill("20");
  await make.getByRole("button", { name: "Make it" }).click();
  await page.getByRole("button", { name: "Phonics (RWI), 20 minutes. Place on the timetable" }).click();
  const place = page.getByRole("dialog");
  await place.getByLabel("Fri", { exact: true }).check();
  await place.getByLabel("Starts").fill("09:00");
  await place.getByRole("button", { name: "Place it" }).click();
  await expect(page.getByRole("button", { name: /^Phonics \(RWI\), Friday 09:00 for 20 minutes/ })).toBeVisible();

  mon = await column(page, "Monday");
  await page.getByRole("button", { name: /^Phonics, Thursday 10:00/ }).hover();
  await page.getByRole("button", { name: "Remove Phonics on Thursday" }).click();
  await expect(page.getByRole("button", { name: /^Phonics, Thursday/ })).toHaveCount(0);

  await page.getByLabel("Day ends").selectOption("21:00");
  await expect(page.locator("span.tabular-nums", { hasText: /^20:00$/ })).toBeVisible();
  await page.getByRole("button", { name: "Make a new block" }).click();
  const club = page.getByRole("dialog");
  await club.getByLabel("Subject").selectOption("pe");
  await club.getByLabel("Name").fill("Judo");
  await club.getByLabel("Minutes").fill("60");
  await club.getByRole("button", { name: "Make it" }).click();
  const judo = page.getByRole("button", { name: "Judo, 60 minutes. Place on the timetable" });
  await judo.scrollIntoViewIfNeeded();
  const mb = await box(judo);
  mon = await column(page, "Monday");
  await dragTo(page, { x: mb.x + 10, y: mb.y + mb.height / 2 }, { x: mon.x + mon.width / 2, y: mon.y + (17 * 60 + 30 - FROM) * PPM + 5 * PPM });
  await expect(page.getByRole("button", { name: /^Judo, Monday 17:30 for 60 minutes/ })).toBeVisible();
  const coverage = page.locator("section", { has: page.getByRole("heading", { name: "Coverage" }) });
  await expect(coverage.getByText("PE", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /^Story and writing, 45 minutes, also Reading and Art\. Place/ }).click();
  const placeStory = page.getByRole("dialog");
  await placeStory.getByLabel("Mon", { exact: true }).check();
  await placeStory.getByLabel("Starts").fill("13:00");
  await placeStory.getByRole("button", { name: "Place it" }).click();
  await expect(page.getByRole("button", { name: /^Story and writing, Monday 13:00 for 45 minutes, also Reading and Art/ })).toBeVisible();
  const art = coverage.locator("li", { hasText: /^Art/ });
  await expect(art).toContainText("45m shared");
  const compound = page.getByRole("group", { name: "Compound lessons" });
  await expect(compound.getByRole("button", { name: /^Cooking, 60 minutes, also Maths/ })).toBeVisible();
  await expect(page.getByRole("group", { name: "Lessons", exact: true }).getByRole("button", { name: /^Cooking/ })).toHaveCount(0);
  await compound.getByRole("button", { name: /^Cooking, 60 minutes/ }).click();
  const placeCooking = page.getByRole("dialog");
  await placeCooking.getByLabel("Wed", { exact: true }).check();
  await placeCooking.getByLabel("Starts").fill("13:00");
  await placeCooking.getByRole("button", { name: "Place it" }).click();
  await expect(page.getByRole("button", { name: /^Cooking, Wednesday 13:00 for 60 minutes, also Maths/ })).toBeVisible();
  await expect(coverage.locator("li", { hasText: /^Design and technology/ })).toContainText("1h");

  await page.getByRole("button", { name: /^Phonics, Tuesday 10:00/ }).click();
  const edit = page.getByRole("dialog");
  await edit.getByLabel("Writing", { exact: true }).check();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: /^Phonics, Tuesday 10:00 for 30 minutes, also Writing/ })).toBeVisible();

  await expect(page.locator("[data-pending]")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.getByRole("button", { name: /^Phonics, Tuesday 10:00 for 30 minutes/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Phonics \(RWI\), Friday 09:00/ })).toBeVisible();
  await expect(page.getByLabel("Day ends")).toHaveValue("21:00");
  await expect(page.getByRole("button", { name: /^Judo, Monday 17:30/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Phonics, Tuesday 10:00 for 30 minutes, also Writing/ })).toBeVisible();
});
