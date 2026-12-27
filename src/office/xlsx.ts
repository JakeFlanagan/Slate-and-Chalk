import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { XML, attr, esc, tokens } from "./xml";

export type Look = "plain" | "title" | "sub" | "head" | "given" | "fill" | "off" | "strong" | "centre" | "done";
export type Cell = string | number | null | { v: string | number; look: Look };

export type Sheet = {
  name: string;
  widths: number[];
  rows: Cell[][];
  look?: Look;
  heights?: Record<number, number>;
  freeze?: { rows: number; cols: number };
  filter?: { row: number; cols: number };
  merges?: string[];
  choices?: { range: string; list: string }[];
  hidden?: boolean;
  colour?: string;
};

const LOOKS: Look[] = ["plain", "title", "sub", "head", "given", "fill", "off", "strong", "centre", "done"];

export function colName(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const STYLES = `${XML}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="6"><font><sz val="11"/><color rgb="FF24302B"/><name val="Calibri"/></font><font><b/><sz val="20"/><color rgb="FF24443A"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF5D6B65"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF24302B"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF7A827E"/><name val="Calibri"/></font></fonts>
<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${["FF2F5D50", "FFFFF8DC", "FFE6E8E6", "FFF1F5F2", "FFDDEFE3"].map((c) => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`).join("")}</fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${["left", "right", "top", "bottom"].map((s) => `<${s} style="thin"><color rgb="FFC3CCC7"/></${s}>`).join("")}<diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${LOOKS.length}">${(
  [
    [0, 0, 0, ""],
    [1, 0, 0, 'vertical="center"'],
    [2, 0, 0, 'wrapText="1" vertical="top"'],
    [3, 2, 1, 'wrapText="1" vertical="center"'],
    [0, 5, 1, 'wrapText="1" vertical="top"'],
    [0, 3, 1, 'wrapText="1" vertical="top"'],
    [5, 4, 1, 'wrapText="1" vertical="top"'],
    [4, 0, 0, 'wrapText="1" vertical="top"'],
    [0, 5, 1, 'horizontal="center" vertical="center" wrapText="1"'],
    [0, 6, 1, 'wrapText="1" vertical="top"'],
  ] as [number, number, number, string][]
)
  .map(([f, fill, b, al]) => `<xf numFmtId="0" fontId="${f}" fillId="${fill}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${al || 'wrapText="1" vertical="top"'}/></xf>`)
  .join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function sheetXml(s: Sheet, first: boolean): string {
  const rows = s.rows
    .map((row, r) => {
      const cells = row
        .map((c, i) => {
          if (c === null) return "";
          const { v, look } = typeof c === "object" ? c : { v: c, look: s.look ?? "plain" };
          const at = `r="${colName(i)}${r + 1}" s="${LOOKS.indexOf(look)}"`;
          if (typeof v === "number") return `<c ${at}><v>${v}</v></c>`;
          return v === "" ? `<c ${at}/>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(v.slice(0, 32000))}</t></is></c>`;
        })
        .join("");
      const h = s.heights?.[r];
      return `<row r="${r + 1}"${h ? ` ht="${h}" customHeight="1"` : ""}>${cells}</row>`;
    })
    .join("");
  const f = s.freeze;
  const pane = f
    ? `<pane${f.cols ? ` xSplit="${f.cols}"` : ""}${f.rows ? ` ySplit="${f.rows}"` : ""} topLeftCell="${colName(f.cols)}${f.rows + 1}" activePane="${f.cols && f.rows ? "bottomRight" : f.cols ? "topRight" : "bottomLeft"}" state="frozen"/>`
    : "";
  const parts = [
    `<sheetPr>${s.colour ? `<tabColor rgb="FF${s.colour}"/>` : ""}<pageSetUpPr fitToPage="1"/></sheetPr>`,
    `<sheetViews><sheetView${first ? ' tabSelected="1"' : ""} showGridLines="0" workbookViewId="0">${pane}</sheetView></sheetViews>`,
    `<sheetFormatPr defaultRowHeight="15"/>`,
    `<cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`,
    `<sheetData>${rows}</sheetData>`,
    s.filter ? `<autoFilter ref="A${s.filter.row}:${colName(s.filter.cols - 1)}${Math.max(s.rows.length, s.filter.row + 1)}"/>` : "",
    s.merges?.length ? `<mergeCells count="${s.merges.length}">${s.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "",
    s.choices?.length
      ? `<dataValidations count="${s.choices.length}">${s.choices.map((c) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorStyle="warning" errorTitle="Not on the list" error="Pick one from the list, or the lesson may not load." sqref="${c.range}"><formula1>${esc(c.list)}</formula1></dataValidation>`).join("")}</dataValidations>`
      : "",
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>',
  ];
  return `${XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${parts.join("")}</worksheet>`;
}

export function writeWorkbook(sheets: Sheet[]): Uint8Array {
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const files: Record<string, string> = {
    "[Content_Types].xml": `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}"${s.hidden ? ' state="hidden"' : ""} r:id="rId${i + 1}"/>`).join("")}</sheets>${
      sheets.some((s) => s.filter)
        ? `<definedNames>${sheets.map((s, i) => (s.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(s.name)}'!$A$${s.filter.row}:$${colName(s.filter.cols - 1)}$${Math.max(s.rows.length, s.filter.row + 1)}</definedName>` : "")).join("")}</definedNames>`
        : ""
    }</workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": STYLES,
  };
  sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s, i === 0)));
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}

export type ReadSheet = { name: string; rows: { n: number; cells: string[] }[] };

const MAX_UNZIPPED = 10 * 1024 * 1024;
const MAX_ROWS = 10_000;
const MAX_COLS = 100;
const MAX_SHEETS = 50;
const MAX_TEXT = 20_000_000;

function colIndex(ref: string): number {
  let n = 0;
  for (const c of ref) {
    if (c < "A" || c > "Z") break;
    n = n * 26 + c.charCodeAt(0) - 64;
  }
  return n - 1;
}

const BUILT_IN_DATES: Record<number, "date" | "time"> = { 14: "date", 15: "date", 16: "date", 17: "date", 18: "time", 19: "time", 20: "time", 21: "time", 22: "date", 45: "time", 46: "time", 47: "time" };

function dateStyles(xml: string): ("date" | "time" | null)[] {
  const custom = new Map<number, "date" | "time">();
  const out: ("date" | "time" | null)[] = [];
  let inXfs = false;
  for (const t of tokens(xml)) {
    if (t.open === "numFmt") {
      const code = (attr(t.attrs!, "formatCode") ?? "").slice(0, 255).replace(/"[^"]*"|\[[^\]]*\]|\\./g, "").toLowerCase();
      if (/[yd]/.test(code)) custom.set(Number(attr(t.attrs!, "numFmtId")), "date");
      else if (/h/.test(code)) custom.set(Number(attr(t.attrs!, "numFmtId")), "time");
    } else if (t.open === "cellXfs") inXfs = true;
    else if (t.close === "cellXfs") inXfs = false;
    else if (inXfs && t.open === "xf") {
      const id = Number(attr(t.attrs!, "numFmtId"));
      out.push(custom.get(id) ?? BUILT_IN_DATES[id] ?? null);
    }
  }
  return out;
}

function sharedStrings(xml: string): string[] {
  const out: string[] = [];
  let now: string | null = null;
  let inText = false;
  let phonetic = false;
  for (const t of tokens(xml)) {
    if (t.open === "si") {
      if (t.empty) out.push("");
      else now = "";
    } else if (t.close === "si") {
      out.push(now ?? "");
      now = null;
    } else if (t.open === "rPh") phonetic = !t.empty;
    else if (t.close === "rPh") phonetic = false;
    else if (t.open === "t") inText = !t.empty;
    else if (t.close === "t") inText = false;
    else if (t.text !== undefined && inText && !phonetic && now !== null) now += t.text;
  }
  return out;
}

function asDate(n: number, kind: "date" | "time", from1904: boolean): string {
  if (kind === "time" || n < 1) {
    const min = Math.round((n % 1) * 1440) % 1440;
    return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  }
  const d = new Date(Date.UTC(1899, 11, 30) + (Math.floor(n) + (from1904 ? 1462 : 0)) * 86_400_000);
  return Number.isNaN(d.getTime()) ? String(n) : d.toISOString().slice(0, 10);
}

export function readWorkbook(bytes: Uint8Array): ReadSheet[] {
  let size = 0;
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (!/^\/?xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/i.test(f.name)) return false;
      size += f.originalSize;
      if (size > MAX_UNZIPPED) throw new Error("too big");
      return true;
    },
  });
  const get = (name: string) => {
    const key = Object.keys(files).find((k) => k.replace(/^\//, "").toLowerCase() === name.toLowerCase());
    return key ? strFromU8(files[key]) : "";
  };
  const book = get("xl/workbook.xml");
  if (!book) throw new Error("not a workbook");
  const targets = new Map<string, string>();
  for (const t of tokens(get("xl/_rels/workbook.xml.rels")))
    if (t.open === "Relationship") targets.set(attr(t.attrs!, "Id") ?? "", (attr(t.attrs!, "Target") ?? "").replace(/^\/?(xl\/)?/, "xl/"));
  const strings = sharedStrings(get("xl/sharedStrings.xml"));
  const styles = dateStyles(get("xl/styles.xml"));
  const from1904 = /date1904="(1|true)"/.test(book);
  const out: ReadSheet[] = [];
  const seen = new Set<string>();
  const budget = { text: MAX_TEXT };
  for (const t of tokens(book)) {
    if (t.open !== "sheet") continue;
    const id = /\s[\w.-]+:id="([^"]*)"/.exec(t.attrs!)?.[1] ?? "";
    const target = targets.get(id) ?? "";
    if (seen.has(target) || seen.size >= MAX_SHEETS) throw new Error("too big");
    seen.add(target);
    out.push({ name: attr(t.attrs!, "name") ?? "", rows: readRows(get(target), strings, styles, from1904, budget) });
  }
  return out;
}

function readRows(xml: string, strings: string[], styles: ("date" | "time" | null)[], from1904: boolean, budget: { text: number }): ReadSheet["rows"] {
  const rows: ReadSheet["rows"] = [];
  let row: { n: number; cells: string[] } | null = null;
  let last = 0;
  let col = -1;
  let type = "";
  let style = 0;
  let value = "";
  let reading = false;
  let phonetic = false;
  for (const t of tokens(xml)) {
    if (t.open === "row") {
      last = Number(attr(t.attrs!, "r")) || last + 1;
      col = -1;
      row = t.empty ? null : { n: last, cells: [] };
    } else if (t.close === "row") {
      if (row?.cells.some((c) => c?.trim())) rows.push({ n: row.n, cells: Array.from(row.cells, (c) => c ?? "") });
      row = null;
      if (rows.length > MAX_ROWS) throw new Error("too big");
    } else if (t.open === "c") {
      const ref = attr(t.attrs!, "r");
      col = ref ? colIndex(ref) : col + 1;
      type = attr(t.attrs!, "t") ?? "n";
      style = Number(attr(t.attrs!, "s") ?? 0);
      value = "";
    } else if (t.open === "rPh") phonetic = !t.empty;
    else if (t.close === "rPh") phonetic = false;
    else if (t.open === "v" || t.open === "t") reading = !t.empty;
    else if (t.close === "v" || t.close === "t") reading = false;
    else if (t.text !== undefined && reading && !phonetic) value += t.text;
    else if (t.close === "c" && row && col >= 0 && col < MAX_COLS) {
      if (type === "s") value = strings[Number(value)] ?? "";
      else if (type === "b") value = value === "1" ? "yes" : "no";
      else if (type === "e") value = "";
      else if (type === "n" && value !== "") {
        const kind = styles[style];
        const n = Number(value);
        value = kind && Number.isFinite(n) ? asDate(n, kind, from1904) : String(Number(n.toPrecision(15)));
      }
      budget.text -= value.length;
      if (budget.text < 0) throw new Error("too big");
      row.cells[col] = value;
    }
  }
  return rows;
}
