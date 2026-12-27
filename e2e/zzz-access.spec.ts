import { expect, test, type Browser, type Page } from "@playwright/test";
import { owner, signInOwner } from "./helpers";

test.describe.configure({ mode: "serial" });

const viewer = { name: "Gran", email: "gran@example.com", password: "a very long password" };

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

async function invite(page: Page, email: string, role: string) {
  await page.goto("/app/settings");
  await page.getByLabel("Their email").fill(email);
  await page.getByLabel("Role", { exact: true }).selectOption(role);
  await page.getByRole("button", { name: "Create invitation" }).click();
  await expect(page.getByText("Invitation created.")).toBeVisible();
  const row = page.locator("div", { has: page.locator("p.font-mono") }).filter({ hasText: email }).last();
  return new URL((await row.locator("p.font-mono").textContent())!).pathname;
}

const newPage = async (browser: Browser) => (await browser.newContext()).newPage();

test("a viewer can look at everything, change nothing, and see no invitation links", async ({ page, browser }) => {
  await signInOwner(page);
  const link = await invite(page, viewer.email, "member");
  await invite(page, "tutor@example.com", "admin");

  const v = await newPage(browser);
  await v.goto(link);
  await v.getByLabel("Your name").fill(viewer.name);
  await v.getByLabel("Password").fill(viewer.password);
  await v.getByRole("button", { name: "Create account and join" }).click();
  await expect(v).toHaveURL(/\/app$/);

  await v.goto("/app/settings");
  await expect(v.getByText("tutor@example.com")).toHaveCount(0);
  await expect(v.getByText("/invite/")).toHaveCount(0);
  await expect(v.getByRole("button", { name: "Save household" })).toHaveCount(0);
  await v.goto("/app/records/reading");
  await expect(v.getByRole("button", { name: "Add to reading log" })).toHaveCount(0);
  const upload = await v.request.post("/api/evidence", { headers: { Origin: new URL(v.url()).origin }, multipart: { childId: "x" } });
  expect(upload.status()).toBe(403);
});

test("someone who is removed loses access straight away", async ({ page, browser }) => {
  const v = await newPage(browser);
  await signIn(v, viewer);
  await v.goto("/app/records");
  const photo = await v.locator('img[src^="/api/evidence/"]').first().getAttribute("src");
  expect((await v.request.get(photo!)).status()).toBe(200);

  await signInOwner(page);
  await page.goto("/app/settings");
  page.on("dialog", (d) => d.accept());
  await page.locator("li", { hasText: viewer.email }).getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("li", { hasText: viewer.email })).toHaveCount(0);

  expect((await v.request.get(photo!)).status()).toBe(404);
  await v.goto("/app");
  await expect(v).toHaveURL(/\/no-household$/);
});

test("signing in never sends you to another site", async ({ page }) => {
  await page.goto("/sign-in?next=//evil.example/app");
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Password").fill(owner.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/app$/);
});

test("over plain http the session cookie is still hidden from scripts", async ({ page, context }) => {
  await signInOwner(page);
  const cookie = (await context.cookies()).find((c) => c.name.endsWith("session_token"));
  expect(cookie).toMatchObject({ httpOnly: true, secure: false, sameSite: "Lax" });
});

test("pages carry the security headers", async ({ request }) => {
  const h = (await request.get("/sign-in")).headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

// Last, because it takes everything with it.
test("deleting the household goes back to first-time setup", async ({ page }) => {
  await signInOwner(page);
  await page.goto("/app/settings/delete");
  await page.getByLabel(/^Type ".*" to confirm$/).fill("The Harpers");
  await page.getByLabel("Your password").fill("not the password");
  await page.getByRole("button", { name: "Delete this household" }).click();
  await expect(page.getByText("That isn't your password.")).toBeVisible();
  await page.getByLabel(/^Type ".*" to confirm$/).fill("The Harpers");
  await page.getByLabel("Your password").fill(owner.password);
  await page.getByRole("button", { name: "Delete this household" }).click();
  await expect(page).toHaveURL(/\/setup$/);
});
