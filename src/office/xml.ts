export const esc = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export const unesc = (s: string) =>
  s
    .replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(\w{2,4}));/gi, (all, dec, hex, name) => {
      if (name) return NAMED[name] ?? all;
      const n = dec ? Number(dec) : parseInt(hex, 16);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    })
    .replace(/_x000D_/g, "")
    .replace(/\r\n?/g, "\n");

export type Token = { open?: string; close?: string; attrs?: string; empty?: boolean; text?: string };

export function* tokens(xml: string): Generator<Token> {
  let at = 0;
  while (at < xml.length) {
    const from = xml.indexOf("<", at);
    if (from !== at) yield { text: unesc(xml.slice(at, from < 0 ? undefined : from)) };
    if (from < 0) return;
    const to = xml.indexOf(">", from);
    if (to < 0) throw new Error("broken file");
    at = to + 1;
    const body = xml.slice(from + 1, to);
    const name = /^\/?[\w.:-]+/.exec(body)?.[0];
    if (!name) continue;
    const plain = name.slice(Math.max(name.lastIndexOf(":"), name.lastIndexOf("/")) + 1);
    if (name[0] === "/") yield { close: plain };
    else yield { open: plain, attrs: body.slice(name.length), empty: body.endsWith("/") };
  }
}

export const attr = (attrs: string, name: string) => {
  const m = new RegExp(`(?:^|\\s)(?:[\\w.-]+:)?${name}="([^"]*)"`).exec(attrs);
  return m ? unesc(m[1]) : undefined;
};

export const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
