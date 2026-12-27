import fs from "node:fs";
import path from "node:path";
import { regionWords } from "./regions";

export type Frontmatter = Record<string, string | string[]>;
export type Doc = { slug: string; meta: Frontmatter; body: string };

export function parseFrontmatter(text: string): { meta: Frontmatter; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta: Frontmatter = {};
  let listKey: string | null = null;
  for (const line of m[1].split(/\r?\n/)) {
    const item = /^\s+-\s+(.*)$/.exec(line);
    if (item && listKey) {
      (meta[listKey] as string[]).push(item[1].trim());
      continue;
    }
    const kv = /^([\w-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const [, key, raw] = kv;
    const value = raw.trim();
    if (value === "") {
      meta[key] = [];
      listKey = key;
    } else if (/^\[.*\]$/.test(value)) {
      meta[key] = value
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      listKey = null;
    } else {
      meta[key] = value.replace(/^"(.*)"$/, "$1");
      listKey = null;
    }
  }
  return { meta, body: text.slice(m[0].length) };
}

const root = () => path.join(/*turbopackIgnore: true*/ process.cwd(), "content");
const cache = new Map<string, Doc[]>();

function loadDir(rel: string): Doc[] {
  if (process.env.NODE_ENV === "production" && cache.has(rel)) return cache.get(rel)!;
  const dir = path.join(root(), rel);
  const docs = fs.existsSync(/*turbopackIgnore: true*/ dir)
    ? fs
        .readdirSync(/*turbopackIgnore: true*/ dir)
        .filter((f) => f.endsWith(".md"))
        .sort()
        .map((f) => {
          const { meta, body } = parseFrontmatter(fs.readFileSync(/*turbopackIgnore: true*/ path.join(dir, f), "utf8"));
          return { slug: f.replace(/^\d+-/, "").replace(/\.md$/, ""), meta, body };
        })
    : [];
  cache.set(rel, docs);
  return docs;
}

export const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(", ") : (v ?? ""));
export const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

export function sources(doc: Doc) {
  return list(doc.meta.sources).map((s) => {
    const [title, url] = s.split("|").map((x) => x.trim());
    return { title, url: url && /^https:\/\//.test(url) ? url : null };
  });
}

// Policies and letters are shared where they can be; {{r.word}} becomes the region's own term.
function forRegion(doc: Doc, region: string): Doc {
  const words = regionWords(region);
  const fill = (t: string) => t.replace(/\{\{r\.(\w+)\}\}/g, (_, k: string) => words[k as keyof typeof words] ?? "");
  const meta = Object.fromEntries(Object.entries(doc.meta).map(([k, v]) => [k, typeof v === "string" ? fill(v) : v]));
  return { ...doc, meta, body: fill(doc.body) };
}

export const guidePages = (region: string) => loadDir(`guide/${region}`);
export const guidePage = (region: string, slug: string) => guidePages(region).find((d) => d.slug === slug);
export const policyTemplates = (region: string) => loadDir("policies/all").map((d) => forRegion(d, region));
export const letterTemplates = (region: string) => loadDir("letters").filter((d) => list(d.meta.regions).includes(region)).map((d) => forRegion(d, region));
export const COUNCIL_LETTERS = new Set(["council-reply", "provision-statement", "ehc-needs-assessment", "complaint", "council-reply-wales", "aln-decision", "consent-to-withdraw", "council-reply-scotland", "additional-support", "education-authority-reply", "statutory-assessment"]);

export const letterTemplate = (region: string, slug: string) => letterTemplates(region).find((d) => d.slug === slug);

export { fillTemplate, markGaps, renderMarkdown } from "./markdown";
