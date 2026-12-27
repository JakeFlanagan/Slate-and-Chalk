import type { Block } from "./blocks";

const row = (cells: string[]) => `| ${cells.map((c) => c.replace(/\|/g, "/").replace(/\n+/g, "; ")).join(" | ")} |`;

export function writeText(title: string, blocks: Block[]): string {
  const out = [`# ${title}`];
  for (const b of blocks) {
    if (b.type === "h1") out.push(`\n# ${b.text}`);
    else if (b.type === "h2") out.push(`\n## ${b.text}`);
    else if (b.type === "h3") out.push(`\n### ${b.text}`);
    else if (b.type === "p" || b.type === "note") out.push(b.text);
    else if (b.type === "bullets") out.push(b.items.map((i) => `- ${i}`).join("\n"));
    else if (b.type === "steps") out.push(b.items.map((i, n) => `${n + 1}. ${i}`).join("\n"));
    else if (b.type === "table") out.push([row(b.head), row(b.head.map(() => "---")), ...b.rows.map(row)].join("\n"));
    else if (b.type === "write") out.push(`${b.label}:`);
  }
  return `${out.join("\n\n")}\n`;
}
