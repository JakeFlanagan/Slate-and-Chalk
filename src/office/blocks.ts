export type Block =
  | { type: "h1" | "h2" | "h3" | "p" | "note"; text: string }
  | { type: "bullets" | "steps"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][]; widths?: number[]; rowHeight?: number }
  | { type: "write"; label: string; lines: number }
  | { type: "page" };

export const h1 = (text: string): Block => ({ type: "h1", text });
export const h2 = (text: string): Block => ({ type: "h2", text });
export const h3 = (text: string): Block => ({ type: "h3", text });
export const p = (text: string): Block => ({ type: "p", text });
export const note = (text: string): Block => ({ type: "note", text });
export const bullets = (...items: string[]): Block => ({ type: "bullets", items });
export const steps = (...items: string[]): Block => ({ type: "steps", items });
export const table = (head: string[], rows: string[][], widths?: number[], rowHeight?: number): Block => ({ type: "table", head, rows, widths, rowHeight });
export const write = (label: string, lines: number): Block => ({ type: "write", label, lines });
export const page: Block = { type: "page" };
