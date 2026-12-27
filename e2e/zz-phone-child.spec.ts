import path from "node:path";
import { devices, expect, test } from "@playwright/test";
import { signInOwner } from "./helpers";

test("the check-in works on a parent's phone used as the child's screen", async ({ browser }) => {
  test.setTimeout(90_000);
  const t = await (await browser.newContext()).newPage();
  await signInOwner(t);
  await t.goto("/app/teach");
  await t.getByLabel("Lesson file").setInputFiles(path.join(process.cwd(), "packs/examples/2026-10-02-home-day.json"));
  await t.getByLabel("Date").fill("2031-01-06"); // its own day, clear of the other tests
  await t.getByRole("button", { name: "Load lessons" }).click();
  await expect(t).toHaveURL(/\/app\/teach\/[0-9a-f-]{36}$/);
  const teachUrl = t.url();
  await t.goto("/app/teach");
  await t.getByRole("button", { name: "Pair a screen for Robin" }).click();
  const code = (await t.locator("p.font-mono").textContent())!.trim();

  const phone = await browser.newContext({ ...devices["Galaxy S9+"] });
  const c = await phone.newPage();
  await signInOwner(c);
  await c.goto("/child");
  await c.getByLabel("Code").fill(code);
  await c.getByRole("button", { name: "Pair this screen" }).tap();
  await expect(c.getByRole("dialog")).toContainText("How are you feeling?");
  await c.getByRole("button", { name: "Ready to go" }).tap();
  await expect(c.getByRole("dialog")).toHaveCount(0);
  await t.goto(teachUrl);
  await expect(t.getByText("Check-in: Ready")).toBeVisible();
});
