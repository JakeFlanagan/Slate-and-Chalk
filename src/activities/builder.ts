import type { Activity, ActivityType } from "./schema";

export type FieldKind = "line" | "lines" | "number" | "check";
export type BuilderField = { name: string; label: string; kind: FieldKind; hint?: string; example?: string };
export type Boxes = Record<string, string>;

export const TYPE_NAME: Record<ActivityType, string> = {
  flash: "Flash cards",
  words: "Read words",
  sentences: "Read sentences",
  timer: "Timed reading",
  spell: "Spelling (sound boxes)",
  paper: "Writing on paper",
  pad: "Number answers",
  numberline: "Number line",
  choose: "Choose one",
  sort: "Sort into groups",
  talk: "Talk",
  pick: "Pick and describe",
  draw: "Drawing (on paper)",
  challenge: "Challenge",
  info: "Instructions",
};

export const TYPE_BLURB: Record<ActivityType, string> = {
  flash: "One big card at a time. You mark each one.",
  words: "Words to read aloud. Tapping one shows its sounds.",
  sentences: "Sentences to read aloud.",
  timer: "A short text to read against the clock, as many goes as they like.",
  spell: "You say the word, they fill a box for each sound.",
  paper: "Dictation or free writing, done on paper and photographed.",
  pad: "Sums or counting, answered on a number pad.",
  numberline: "A number line with gaps to fill.",
  choose: "Questions with answers to tap.",
  sort: "Cards to put in the right box.",
  talk: "Questions to talk about, with room to type what they say.",
  pick: "Choose a few cards, then say more about each.",
  draw: "Draw on paper, then take a photo.",
  challenge: "Something to go and do.",
  info: "Something to read or follow. Nothing to answer.",
};

export const FIELDS: Record<ActivityType, BuilderField[]> = {
  flash: [{ name: "items", label: "Cards", kind: "lines", hint: "One per line: a sound, a word or a number.", example: "ay\nigh\nee" }],
  words: [
    { name: "items", label: "Words", kind: "lines", hint: "One word per line. Put / between the sounds and they show when the word is tapped.", example: "n/igh/t\npl/ay\nsaid" },
    { name: "fred", label: "Tapping a word shows its sounds", kind: "check" },
  ],
  sentences: [{ name: "items", label: "Sentences", kind: "lines", hint: "One per line.", example: "The cat sat on the mat.\nCan you see the moon?" }],
  timer: [{ name: "text", label: "Text to read", kind: "lines", example: "Tom ran up the hill. It was hot. He sat down to rest." }],
  spell: [{ name: "items", label: "Words", kind: "lines", hint: "One per line, with / between sounds.", example: "s/t/ay\nn/igh/t" }],
  paper: [
    { name: "say", label: "What you'll read out", kind: "line", hint: "For dictation. Leave empty for free writing." },
    { name: "starters", label: "Sentence starters", kind: "lines", hint: "One per line." },
    { name: "checklist", label: "Checklist", kind: "lines", hint: "One per line.", example: "Capital letter at the start\nFinger spaces\nFull stop at the end" },
  ],
  pad: [
    { name: "items", label: "Questions", kind: "lines", hint: "One question per line, then = and the answer. To count pictures, write the picture, x and how many: 🍎 x 9", example: "3 + 4 = 7\nOne more than 5 is = 6\n🍎 x 9" },
    { name: "max", label: "Biggest number on the pad", kind: "number", example: "10" },
  ],
  numberline: [
    { name: "lines", label: "Number lines", kind: "lines", hint: "One per line. Say where the line starts and ends, then which numbers to leave blank.", example: "0 to 10: 3, 7\n20 to 10: 18, 14" },
    { name: "max", label: "Biggest number on the pad", kind: "number", example: "20" },
  ],
  choose: [{ name: "items", label: "Questions", kind: "lines", hint: "One question per line. Put | between the question and each answer, and * after the right one.", example: "Which is a mammal? | frog | dog* | duck\nWhich is bigger? | 3 | 7*" }],
  sort: [{ name: "bins", label: "Boxes and what goes in them", kind: "lines", hint: "One box per line, two to four boxes. Write the box's name, a colon, then what goes in it.", example: "Living: tree, cat, mushroom\nNot living: rock, car" }],
  talk: [{ name: "fields", label: "Questions", kind: "lines", hint: "One per line.", example: "What happened first?\nHow did it end?" }],
  pick: [
    { name: "options", label: "Cards", kind: "lines", hint: "One per line. Add a picture after | if you like.", example: "Dragon | 🐉\nCastle | 🏰\nBoat | ⛵" },
    { name: "count", label: "How many to pick", kind: "number", example: "2" },
    { name: "detail", label: "What to say about each", kind: "line", example: "In my version it is ..." },
  ],
  draw: [{ name: "canvases", label: "Drawings", kind: "lines", hint: "One per line, up to four.", example: "Before\nAfter" }],
  challenge: [{ name: "text", label: "The challenge", kind: "lines", example: "Find five things in the house that are round." }],
  info: [
    { name: "text", label: "Text", kind: "lines", example: "Today we're looking at the seasons." },
    { name: "bullets", label: "Points", kind: "lines", hint: "One per line." },
  ],
};

const lines = (s: string | undefined) => (s ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const sounds = (s: string) => s.split("/").map((p) => p.trim()).filter(Boolean);
const number = (s: string) => (/^-?\d+$/.test(s) ? Number(s) : s);
const whole = (s: string | undefined, fallback: number) => (/^\d+$/.test((s ?? "").trim()) ? Number(s) : fallback);
const letters = "abcdefghijklmnopqrstuvwxyz";

export function toBoxes(a: Activity): Boxes {
  switch (a.type) {
    case "flash":
    case "sentences":
      return { items: a.items.join("\n") };
    case "words":
      return { items: a.items.map((w) => (Array.isArray(w) ? w.join("/") : w)).join("\n"), fred: a.fred ? "yes" : "" };
    case "timer":
    case "challenge":
      return { text: a.text };
    case "spell":
      return { items: a.items.map((w) => w.join("/")).join("\n") };
    case "paper":
      return { say: a.say ?? "", starters: (a.starters ?? []).join("\n"), checklist: a.checklist.join("\n") };
    case "pad":
      return {
        items: a.items
          .map((it) => {
            const counting = it.show && it.count ? `${it.show} x ${it.count}` : (it.show ?? "");
            const q = [it.prompt, counting].filter(Boolean).join(" | ");
            return !it.prompt && it.count === it.answer ? q : `${q} = ${it.answer}`;
          })
          .join("\n"),
        max: String(a.max),
      };
    case "numberline":
      return { lines: a.lines.map((l) => `${l.from} to ${l.to}: ${l.blanks.join(", ")}`).join("\n"), max: String(a.max) };
    case "choose":
      return { items: a.items.map((it) => [it.prompt ?? "", ...it.options.map((o) => (String(o) === String(it.answer) ? `${o}*` : String(o)))].join(" | ")).join("\n") };
    case "sort":
      return {
        bins: a.bins
          .map((b) => {
            const items = a.items.filter((it) => it.bin === b.key).map((it) => it.text);
            return `${b.label}: ${items.some((t) => t.includes(",")) ? `${items.join(" | ")} |` : items.join(", ")}`;
          })
          .join("\n"),
      };
    case "talk":
      return { fields: a.fields.join("\n") };
    case "pick":
      return { options: a.options.map((o) => (o.icon ? `${o.label} | ${o.icon}` : o.label)).join("\n"), count: String(a.count), detail: a.detail };
    case "draw":
      return { canvases: a.canvases.join("\n") };
    case "info":
      return { text: a.text ?? "", bullets: (a.bullets ?? []).join("\n") };
  }
}

export function fromBoxes(type: ActivityType, b: Boxes): Record<string, unknown> {
  switch (type) {
    case "flash":
    case "sentences":
      return { items: lines(b.items) };
    case "words":
      return { items: lines(b.items).map((l) => (l.includes("/") ? sounds(l) : l)), fred: b.fred === "yes" };
    case "timer":
    case "challenge":
      return { text: (b.text ?? "").trim() };
    case "spell":
      return { items: lines(b.items).map(sounds) };
    case "paper": {
      const starters = lines(b.starters);
      return { say: b.say?.trim() || undefined, starters: starters.length ? starters : undefined, checklist: lines(b.checklist) };
    }
    case "pad":
      return {
        items: lines(b.items).map((l) => {
          const m = /^(.*?)=\s*(\d+)$/.exec(l);
          const question = (m ? m[1] : l).trim();
          const parts = question.split("|").map((p) => p.trim());
          const picture = /^(\S+)\s*[x×]\s*(\d+)$/i.exec(parts[parts.length - 1]);
          const counting = picture && !/^[\d.]+$/.test(picture[1]) ? { show: picture[1], count: Number(picture[2]) } : undefined;
          const prompt = (counting ? parts.slice(0, -1) : parts).join(" | ") || undefined;
          return { ...(prompt ? { prompt } : {}), ...counting, answer: m ? Number(m[2]) : counting?.count };
        }),
        max: whole(b.max, 10),
      };
    case "numberline":
      return {
        lines: lines(b.lines).map((l) => {
          const m = /^(-?\d+)\s*(?:to|-)\s*(-?\d+)\s*:\s*(.*)$/i.exec(l);
          return m ? { from: Number(m[1]), to: Number(m[2]), blanks: m[3].split(/[,\s]+/).filter(Boolean).map(Number) } : { from: l };
        }),
        max: whole(b.max, 10),
      };
    case "choose":
      return {
        items: lines(b.items).map((l) => {
          const [prompt, ...rest] = l.split("|").map((p) => p.trim());
          const right = rest.find((o) => o.endsWith("*"));
          const clean = (o: string) => number(o.replace(/\*$/, "").trim());
          return { ...(prompt ? { prompt } : {}), options: rest.filter(Boolean).map(clean), answer: right ? clean(right) : undefined };
        }),
      };
    case "sort": {
      const rows = lines(b.bins).map((l, i) => {
        const at = l.indexOf(":");
        const rest = at < 0 ? "" : l.slice(at + 1);
        return { key: letters[i] ?? "z", label: (at < 0 ? l : l.slice(0, at)).trim(), items: rest.split(rest.includes("|") ? "|" : ",").map((x) => x.trim()).filter(Boolean) };
      });
      const items: { text: string; bin: string }[] = [];
      for (let i = 0; i < Math.max(0, ...rows.map((r) => r.items.length)); i++) for (const r of rows) if (r.items[i]) items.push({ text: r.items[i], bin: r.key });
      return { bins: rows.map(({ key, label }) => ({ key, label })), items };
    }
    case "talk":
      return { fields: lines(b.fields) };
    case "pick":
      return {
        options: lines(b.options).map((l) => {
          const [label, icon] = l.split("|").map((p) => p.trim());
          return icon ? { label, icon } : { label };
        }),
        count: whole(b.count, 2),
        ...(b.detail?.trim() ? { detail: b.detail.trim() } : {}),
      };
    case "draw":
      return { canvases: lines(b.canvases) };
    case "info": {
      const bullets = lines(b.bullets);
      return { text: b.text?.trim() || undefined, bullets: bullets.length ? bullets : undefined };
    }
  }
}

export function boxProblem(type: ActivityType, b: Boxes): string | null {
  const raw = fromBoxes(type, b);
  const main = FIELDS[type][0];
  if (type !== "paper" && type !== "info" && !b[main.name]?.trim()) return `Fill in the "${main.label}" box.`;
  if (type === "pad") {
    const bad = lines(b.items).find((_, i) => (raw.items as { answer?: number }[])[i].answer === undefined);
    if (bad) return `"${bad}" needs an answer: put = and a number at the end.`;
  }
  if (type === "choose") {
    for (const [i, l] of lines(b.items).entries()) {
      const it = (raw.items as { options: unknown[]; answer?: unknown }[])[i];
      if (it.options.length < 2) return `"${l}" needs at least two answers, with | between them.`;
      if (it.answer === undefined) return `"${l}" needs a * after the right answer.`;
    }
  }
  if (type === "numberline") {
    const bad = lines(b.lines).find((l) => !/^-?\d+\s*(to|-)\s*-?\d+\s*:\s*-?\d+/i.test(l));
    if (bad) return `"${bad}" should look like: 0 to 10: 3, 7`;
  }
  if (type === "sort") {
    if ((raw.bins as unknown[]).length < 2) return "Add at least two boxes, one per line.";
    const bad = lines(b.bins).find((l) => !l.includes(":"));
    if (bad) return `"${bad}" needs a : after the box's name, then what goes in it.`;
  }
  if (type === "info" && !raw.text && !raw.bullets) return "Add some text or points.";
  return null;
}
