import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { readWorkbook, writeWorkbook, type Cell } from "../src/office/xlsx";
import { signInOwner } from "./helpers";

test("a planning pack is downloaded, filled in and loaded back", async ({ page }) => {
  test.setTimeout(90_000);
  await signInOwner(page);
  await page.goto("/app/plan/pack");
  await page.getByLabel("School year").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Update" }).click();
  await expect(page).toHaveURL(/start=\d{4}/);

  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download the planning pack" }).click();
  const zip = unzipSync(new Uint8Array(fs.readFileSync(await (await waiting).path())));
  const book = zip["Planning pack/2 Planning workbook.xlsx"];
  expect(zip["Planning pack/1 Planning guide.docx"]).toBeTruthy();

  const filled = (title: string) =>
    Buffer.from(
      writeWorkbook(
        readWorkbook(book).map((s) => {
          const rows: Cell[][] = [];
          for (const r of s.rows) rows[r.n - 1] = r.cells;
          const first = s.name === "Lessons" ? rows.find((r) => r?.[0] === "Science") : undefined;
          if (first) {
            first[2] = title;
            first[3] = "Seasons";
          }
          return { name: s.name, widths: [], rows: Array.from(rows, (r) => r ?? []) };
        }),
      ),
    );
  const load = async (title: string) => {
    await page.getByLabel("Your filled-in workbook").setInputFiles({ name: "Planning workbook.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: filled(title) });
    await page.getByRole("button", { name: "Load lessons" }).click();
  };
  await load("");
  await expect(page.getByText("no title")).toBeVisible();
  await load("Signs of autumn");
  await expect(page.getByText("1 lesson added and planned into the calendar.")).toBeVisible();
  await load("Signs of autumn");
  await expect(page.getByText("Nothing new to add. 1 lesson was already there and left alone.")).toBeVisible();

  await page.goto("/app/plan/units");
  await page.getByRole("link", { name: /Seasons/ }).click();
  await expect(page.getByText("Signs of autumn").first()).toBeVisible();
});
