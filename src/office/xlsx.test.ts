import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { readWorkbook, writeWorkbook } from "./xlsx";

const rels = '<Relationships><Relationship Id="r1" Target="worksheets/s.xml"/></Relationships>';
const one = '<workbook><sheets><sheet name="Lessons" r:id="r1"/></sheets></workbook>';
const row = '<row r="1"><c t="inlineStr"><is><t>x</t></is></c></row>';
const file = (book: string, sheet: string, extra: Record<string, string> = {}) =>
  zipSync(Object.fromEntries(Object.entries({ "xl/workbook.xml": book, "xl/_rels/workbook.xml.rels": rels, "xl/worksheets/s.xml": sheet, ...extra }).map(([k, v]) => [k, strToU8(v)])));

describe("workbooks", () => {
  it("come back as they were written", () => {
    const [s] = readWorkbook(writeWorkbook([{ name: "A & B", widths: [1], rows: [['a <b> "c"\nd', 3, null, "é"]] }]));
    expect(s.name).toBe("A & B");
    expect(s.rows[0].cells[0]).toBe('a <b> "c"\nd');
    expect(s.rows[0].cells[1]).toBe("3");
  });

  it.each([
    ["a tag that never ends", file(one, `<${"a".repeat(80_000)}`)],
    ["one sheet listed hundreds of times", file(`<workbook><sheets>${'<sheet name="a" r:id="r1"/>'.repeat(400)}</sheets></workbook>`, row.repeat(2000))],
    ["a file that unpacks to something huge", file(one, row + " ".repeat(11 * 1024 * 1024))],
    ["a long text used thousands of times", file(one, '<row><c t="s"><v>0</v></c></row>'.repeat(9000), { "xl/sharedStrings.xml": `<sst><si><t>${"x y ".repeat(50_000)}</t></si></sst>` })],
  ])("refuse %s quickly", (_, bytes) => {
    const start = performance.now();
    expect(() => readWorkbook(bytes)).toThrow();
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it("aren't slowed down by an odd number format", () => {
    const start = performance.now();
    readWorkbook(file(one, row, { "xl/styles.xml": `<numFmts><numFmt numFmtId="200" formatCode="${"[".repeat(80_000)}"/></numFmts>` }));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
