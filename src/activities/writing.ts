// "I can see free sheep" logs "three -> free" rather than just wrong.

export type WritingCheck = {
  exact: boolean;
  misspellings: { target: string; wrote: string }[];
  missing: string[];
  extra: string[];
  capitalStart: boolean;
  fullStop: boolean;
  spaces: number;
};

const words = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}'’-]/gu, ""))
    .filter(Boolean);

const norm = (w: string) => w.toLowerCase().replace(/[’]/g, "'");

export function checkWriting(target: string, wrote: string): WritingCheck {
  const t = words(target);
  const w = words(wrote);
  const a = t.map(norm);
  const b = w.map(norm);

  // Longest common subsequence of words, as anchors.
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);

  const misspellings: WritingCheck["misspellings"] = [];
  const missing: string[] = [];
  const extra: string[] = [];
  let gapT: string[] = [];
  let gapW: string[] = [];
  const flush = () => {
    const n = Math.min(gapT.length, gapW.length);
    for (let k = 0; k < n; k++) misspellings.push({ target: gapT[k], wrote: gapW[k] });
    missing.push(...gapT.slice(n));
    extra.push(...gapW.slice(n));
    gapT = [];
    gapW = [];
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      flush();
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) gapT.push(t[i++]);
    else gapW.push(w[j++]);
  }
  while (i < a.length) gapT.push(t[i++]);
  while (j < b.length) gapW.push(w[j++]);
  flush();

  const trimmed = wrote.trim();
  return {
    exact: misspellings.length === 0 && missing.length === 0 && extra.length === 0,
    misspellings,
    missing,
    extra,
    capitalStart: /^\p{Lu}/u.test(trimmed),
    fullStop: /[.!?]$/.test(trimmed),
    spaces: (trimmed.match(/\s+/g) ?? []).length,
  };
}
