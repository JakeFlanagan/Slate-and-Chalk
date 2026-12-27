import { strToU8, zipSync } from "fflate";
import type { Block } from "./blocks";
import { XML, esc } from "./xml";

const PAGE_WIDTH = 9900;
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

const run = (s: string, props = "") =>
  s
    .split("\n")
    .map((l, i) => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${esc(l)}</w:t></w:r>`)
    .join("");

const para = (s: string, style = "", extra = "") => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}${extra}</w:pPr>${run(s)}</w:p>`;

function tableXml(head: string[], rows: string[][], widths: number[] | undefined, height: number | undefined): string {
  const cols = Math.max(head.length, ...rows.map((r) => r.length), 1);
  const w = Array.from({ length: cols }, (_, i) => widths?.[i] ?? 1);
  const total = w.reduce((a, b) => a + b, 0);
  const wide = w.map((x) => Math.round((x / total) * PAGE_WIDTH));
  const cell = (s: string, i: number, isHead: boolean) =>
    `<w:tc><w:tcPr><w:tcW w:w="${wide[i]}" w:type="dxa"/>${isHead ? '<w:shd w:val="clear" w:color="auto" w:fill="2F5D50"/>' : ""}</w:tcPr><w:p><w:pPr><w:pStyle w:val="Cell"/></w:pPr>${run(s, isHead ? '<w:b/><w:color w:val="FFFFFF"/>' : "")}</w:p></w:tc>`;
  const row = (r: string[], isHead: boolean) =>
    `<w:tr><w:trPr><w:cantSplit/>${!isHead && height ? `<w:trHeight w:val="${Math.round(height * 20)}" w:hRule="atLeast"/>` : ""}${isHead ? "<w:tblHeader/>" : ""}</w:trPr>${w.map((_, i) => cell(r[i] ?? "", i, isHead)).join("")}</w:tr>`;
  const line = (s: string) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="B7C2BC"/>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${PAGE_WIDTH}" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(line).join("")}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${wide.map((x) => `<w:gridCol w:w="${x}"/>`).join("")}</w:tblGrid>${head.some(Boolean) ? row(head, true) : ""}${rows.map((r) => row(r, false)).join("")}</w:tbl>${para("", "Gap")}`;
}

export function writeDocument(title: string, blocks: Block[]): Uint8Array {
  let lists = 1;
  const body = blocks
    .map((b) => {
      switch (b.type) {
        case "h1":
          return para(b.text, "Heading1");
        case "h2":
          return para(b.text, "Heading2");
        case "h3":
          return para(b.text, "Heading3");
        case "p":
          return para(b.text);
        case "note":
          return para(b.text, "Note");
        case "bullets":
          return b.items.map((i) => para(i, "Item", '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>')).join("");
        case "steps":
          lists++;
          return b.items.map((i) => para(i, "Item", `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${lists}"/></w:numPr>`)).join("");
        case "table":
          return tableXml(b.head, b.rows, b.widths, b.rowHeight);
        case "write":
          return para(b.label, "Heading3") + tableXml([], Array.from({ length: b.lines }, () => [""]), undefined, 22);
        case "page":
          return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      }
    })
    .join("");
  const style = (id: string, name: string, ppr: string, rpr: string, next = "Normal") =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="${next}"/><w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
  const styles = `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:color w:val="24302B"/><w:sz w:val="22"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${[
    style("Title", "Title", '<w:spacing w:after="60"/>', '<w:b/><w:color w:val="24443A"/><w:sz w:val="52"/>'),
    style("Heading1", "heading 1", '<w:keepNext/><w:spacing w:before="320" w:after="120"/><w:outlineLvl w:val="0"/>', '<w:b/><w:color w:val="24443A"/><w:sz w:val="36"/>'),
    style("Heading2", "heading 2", '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/>', '<w:b/><w:color w:val="2F5D50"/><w:sz w:val="28"/>'),
    style("Heading3", "heading 3", '<w:keepNext/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="2"/>', '<w:b/><w:sz w:val="23"/>'),
    style("Note", "Note", '<w:pBdr><w:left w:val="single" w:sz="24" w:space="8" w:color="E0A050"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="FFF8E8"/><w:ind w:left="200" w:right="200"/>', ""),
    style("Item", "List Paragraph", '<w:spacing w:after="60"/>', "", "Item"),
    style("Cell", "Table text", '<w:spacing w:after="0" w:line="252" w:lineRule="auto"/>', '<w:sz w:val="20"/>', "Cell"),
    style("Gap", "Table gap", '<w:spacing w:after="60" w:line="120" w:lineRule="exact"/>', '<w:sz w:val="8"/>'),
  ].join("")}</w:styles>`;
  const level = (fmt: string, text: string) => `<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="500" w:hanging="300"/></w:pPr></w:lvl>`;
  const numbering = `${XML}<w:numbering ${W}><w:abstractNum w:abstractNumId="0">${level("bullet", "\u2022")}</w:abstractNum><w:abstractNum w:abstractNumId="1">${level("decimal", "%1.")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${Array.from({ length: lists - 1 }, (_, i) => `<w:num w:numId="${i + 2}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join("")}</w:numbering>`;
  const pkg = "http://schemas.openxmlformats.org/package/2006";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const type = "application/vnd.openxmlformats-officedocument.wordprocessingml";
  const files = {
    "[Content_Types].xml": `${XML}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${type}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${type}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${type}.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="${type}.footer+xml"/></Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${XML}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${rel}/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="${rel}/footer" Target="footer1.xml"/></Relationships>`,
    "word/styles.xml": styles,
    "word/numbering.xml": numbering,
    "word/footer1.xml": `${XML}<w:ftr ${W}><w:p><w:pPr><w:pStyle w:val="Cell"/><w:jc w:val="right"/></w:pPr>${run(`${title}   `, '<w:color w:val="7A827E"/>')}<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
    "word/document.xml": `${XML}<w:document ${W} xmlns:r="${rel}"><w:body>${para(title, "Title")}${body}<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}
