import { expect, test } from "@playwright/test";
import { signInOwner } from "./helpers";

test("guide: read the law for England, with sources", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/guide");
  await page.getByRole("link", { name: /The law and your duties/ }).click();
  await expect(page.getByRole("heading", { name: "The law and your duties" })).toBeVisible();
  await expect(page.getByText("efficient full-time education suitable")).toBeVisible();
  await expect(page.getByRole("link", { name: "Education Act 1996, section 7" })).toHaveAttribute("href", /legislation\.gov\.uk/);
  await page.getByRole("link", { name: /Taking your child out of school →/ }).click();
  await expect(page.getByRole("heading", { name: "Taking your child out of school" })).toBeVisible();
});

test("policies: start from a template, fill it, adopt it", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/guide/policies");
  await page.getByRole("button", { name: "Start from the Online Safety Policy template" }).click();
  await expect(page).toHaveURL(/\/app\/guide\/policies\/[0-9a-f-]{36}$/);
  const policy = page.getByRole("article", { name: "Policy" });
  await expect(policy.getByText("Robin").first()).toBeVisible();
  await expect(policy.getByText("draft")).toBeVisible();
  const box = page.getByLabel("Policy text");
  await box.fill(((await box.inputValue()) as string).replace("[tablet / laptop]", "the family laptop"));
  await expect(page.getByLabel("Preview").getByText("the family laptop")).toBeVisible();
  await page.getByRole("button", { name: "Adopt today" }).click();
  await expect(policy.getByText(/adopted .* version 1 · next review/)).toBeVisible();
  await expect(policy.getByText("the family laptop")).toBeVisible();
  await page.getByRole("link", { name: "All policies" }).click();
  await expect(page.getByText(/^Adopted /)).toBeVisible();
});

test("letters: write a reply to the council, mark it sent, see it in the council log", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/guide/letters");
  await page.getByRole("button", { name: "Write: Reply to the council" }).click();
  const letter = page.getByRole("article", { name: "Letter" });
  await expect(letter.getByText("Alex Harper").first()).toBeVisible();
  await expect(letter.getByText(/Re: Robin/)).toBeVisible();
  await expect(letter.locator("mark.gap").first()).toBeVisible();
  await page.getByRole("button", { name: "Save and mark as sent" }).click();
  await expect(page.getByText(/^Sent /)).toBeVisible();

  await page.goto("/app/compliance/council");
  await expect(page.getByText("Sent: Reply to the council: Robin")).toBeVisible();
});

test("compliance: council contact with a reply date, a reminder, wellbeing, and Today's card", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/compliance/council");
  await page.getByLabel("What was said or asked").fill("EHE officer asked for a description of education");
  await page.getByLabel("Reply needed by").fill("2099-01-15");
  await page.getByRole("button", { name: "Add to log" }).click();
  await expect(page.getByText("Reply by 15 Jan 2099")).toBeVisible();

  await page.goto("/app/compliance/calendar");
  await expect(page.getByRole("link", { name: /Council: EHE officer asked/ })).toBeVisible();
  await page.getByLabel("What", { exact: true }).fill("Renew library cards");
  await page.getByRole("button", { name: "Add reminder" }).click();
  await page.getByRole("button", { name: "Done: Renew library cards" }).click();
  await expect(page.getByRole("button", { name: "Done: Renew library cards" })).toHaveCount(0);

  await page.goto("/app/compliance");
  await expect(page.getByRole("heading", { name: /Law watch/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Children's Wellbeing and Schools Act 2026" })).toBeVisible();

  await page.goto("/app/compliance/wellbeing");
  await expect(page.getByText("The last twelve weeks for Robin")).toBeVisible();

  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Keep an eye on" })).toBeVisible();
});

test("compliance: the official rules for a child, with sources", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/compliance");
  await page.getByRole("link", { name: "The rules", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your child must get a suitable full-time education" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Year 1 phonics check" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Education Act 1996, section 7", exact: true })).toHaveAttribute("href", /legislation\.gov\.uk/);
  await page.getByRole("button", { name: "Check gov.uk for changes" }).click();
  await expect(page.getByRole("status").getByText(/No changes on|These pages have changed|couldn't reach GOV\.UK/)).toBeVisible({ timeout: 15_000 });
});
