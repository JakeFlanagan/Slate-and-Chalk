import { expect, type Page } from "@playwright/test";

export const owner = { name: "Alex Harper", email: "alex@example.com", password: "correct horse battery" };

export async function signInOwner(page: Page) {
  await page.goto("/");
  if (page.url().endsWith("/setup")) {
    await page.getByLabel("Your name").fill(owner.name);
    await page.getByLabel("Email").fill(owner.email);
    await page.getByLabel("Password").fill(owner.password);
    await page.getByLabel("Household name").fill("The Harpers");
    await page.getByLabel("Name", { exact: true }).fill("Robin");
    await page.getByLabel("School year").fill("Year 1");
    await page.getByRole("button", { name: "Set up Slate & Chalk" }).click();
  } else if (!page.url().includes("/app")) {
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(owner.email);
    await page.getByLabel("Password").fill(owner.password);
    await page.getByRole("button", { name: "Sign in" }).click();
  }
  await expect(page).toHaveURL(/\/app/);
}
