import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const owner = { name: "Alex Harper", email: "alex@example.com", password: "correct horse battery" };
const teacher = { name: "Sam Teacher", email: "sam@example.com", password: "another long password" };
let inviteLink = "";

test("first run sets up the owner, household and first child", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/setup$/);
  await page.getByLabel("Your name").fill(owner.name);
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Password").fill(owner.password);
  await page.getByLabel("Household name").fill("The Harpers");
  await page.getByLabel("Where you live").selectOption("england");
  await page.getByLabel("Council (optional)").fill("Leeds");
  await page.getByLabel("Name", { exact: true }).fill("Robin");
  await page.getByLabel("School year").fill("Year 1");
  await page.getByRole("button", { name: "Set up Slate & Chalk" }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Alex");
  await expect(page.getByRole("heading", { name: "Robin" })).toBeVisible();
  await expect(page.locator("[data-theme]").nth(1)).toHaveAttribute("data-theme", "chalkboard");
  await expect(page.getByText("England · Leeds")).toBeVisible();
});

test("setup can't be run twice", async ({ page }) => {
  await page.goto("/setup");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("switching the household theme restyles the app", async ({ page }) => {
  await signIn(page, owner);
  await page.goto("/app/settings");
  await page.locator('label:has(input[name="theme"][value="garden_path"])').first().click();
  await page.getByRole("button", { name: "Save household" }).click();
  await expect(page.getByText("Saved.").first()).toBeVisible();
  await page.reload();
  await expect(page.locator("div[data-theme]").first()).toHaveAttribute("data-theme", "garden_path");
});

test("adding a second child", async ({ page }) => {
  await signIn(page, owner);
  await page.goto("/app/settings");
  const add = page.locator("form", { has: page.getByRole("button", { name: "Add child" }) });
  await add.getByLabel("Name").fill("Beatrice");
  await add.getByLabel("Their screen's theme").selectOption("paper_crayon");
  await add.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByText("Beatrice added.")).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Beatrice" })).toBeVisible();
  await page.goto("/app/settings");
  await expect(page.locator("form", { has: page.locator('input[name="name"][value="Beatrice"]') }).getByLabel("Their screen's theme")).toHaveValue("paper_crayon");
});

test("the owner invites a teacher", async ({ page }) => {
  await signIn(page, owner);
  await page.goto("/app/settings");
  await page.getByLabel("Their email").fill(teacher.email);
  await page.getByLabel("Role").selectOption("admin");
  await page.getByRole("button", { name: "Create invitation" }).click();
  await expect(page.getByText("Invitation created.")).toBeVisible();
  inviteLink = (await page.locator("p.font-mono").first().textContent()) ?? "";
  expect(inviteLink).toContain("/invite/");
});

test("nobody can sign up without an invitation", async ({ page }) => {
  await page.goto("/sign-in");
  expect((await page.request.get("/sign-up")).status()).toBe(404);
  const origin = new URL(page.url()).origin;
  const res = await page.request.post("/api/auth/sign-up/email", { data: { name: "Stranger", email: "stranger@example.com", password: "a long password" }, headers: { Origin: origin } });
  expect(res.ok()).toBe(false);
});

test("the teacher accepts and joins the household", async ({ page }) => {
  await page.goto(new URL(inviteLink).pathname);
  await expect(page.getByRole("heading", { name: "Join The Harpers" })).toBeVisible();
  await page.getByLabel("Your name").fill(teacher.name);
  await page.getByLabel("Password").fill(teacher.password);
  await page.getByRole("button", { name: "Create account and join" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Robin" })).toBeVisible();
  await page.goto("/app/settings");
  await expect(page.getByText("Only the household owner can invite people.")).toBeVisible();
  await expect(page.getByText("Teacher").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Export and delete" })).toHaveCount(0);
  expect((await page.request.get("/api/export/all")).status()).toBe(403);
});

test("the used invitation can't be reused", async ({ page }) => {
  await page.goto(new URL(inviteLink).pathname);
  await expect(page.getByText("This invitation has already been used.")).toBeVisible();
});

async function signIn(page: import("@playwright/test").Page, who: { email: string; password: string }) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}
