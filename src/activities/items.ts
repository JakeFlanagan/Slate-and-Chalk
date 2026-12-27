import type { Activity } from "./schema";

export type Item = {
  key: string;
  label: string;
  answer?: string;
  parts?: string[];
  oral: boolean;
};

const joinWord = (w: string | string[]) => (Array.isArray(w) ? w.join("") : w);
const partsOf = (w: string | string[]) => (Array.isArray(w) ? w : undefined);

export function itemsOf(a: Activity): Item[] {
  switch (a.type) {
    case "flash":
      return a.items.map((s) => ({ key: s, label: s, parts: [s], oral: true }));
    case "words":
      return a.items.map((w) => ({ key: joinWord(w), label: joinWord(w), parts: partsOf(w), oral: true }));
    case "sentences":
      return a.items.map((s) => ({ key: s, label: s, oral: true }));
    case "spell":
      return a.items.map((p) => ({ key: p.join(""), label: p.join(""), answer: p.join(" · "), parts: p, oral: false }));
    case "paper":
      return [{ key: a.say ?? a.title, label: a.say ?? "Their writing", answer: a.say, oral: false }];
    case "pad":
      return a.items.map((it, i) => {
        const label = it.prompt ?? (it.show && it.count ? `${it.show} × ${it.count}` : `Question ${i + 1}`);
        return { key: label, label, answer: String(it.answer), oral: false };
      });
    case "numberline":
      return a.lines.flatMap((ln) =>
        ln.blanks.map((b) => ({ key: `${ln.from}→${ln.to}: ${b}`, label: `${ln.from} to ${ln.to}, gap at ${b}`, answer: String(b), oral: false })),
      );
    case "choose":
      return a.items.map((it) => {
        const label = it.prompt ?? it.options.join(" or ");
        return { key: label, label, answer: String(it.answer), oral: false };
      });
    case "sort":
      return a.items.map((it) => ({
        key: it.text,
        label: it.text,
        answer: a.bins.find((b) => b.key === it.bin)?.label ?? it.bin,
        oral: false,
      }));
    case "challenge":
      return [{ key: a.text, label: a.text, oral: true }];
    case "timer":
    case "talk":
    case "pick":
    case "draw":
    case "info":
      return [];
  }
}

export const defaultSkill: Record<Activity["type"], string> = {
  flash: "phonics.sounds",
  words: "phonics.reading-words",
  sentences: "reading.sentences",
  timer: "reading.fluency",
  spell: "phonics.spelling",
  paper: "writing.sentences",
  pad: "maths.number",
  numberline: "maths.counting",
  choose: "maths.comparing",
  sort: "sorting",
  talk: "speaking",
  pick: "speaking",
  draw: "drawing",
  challenge: "challenge",
  info: "info",
};

export function skillOf(subject: string, a: Activity): string {
  if (a.skill) return a.skill;
  const d = defaultSkill[a.type];
  return a.type === "sort" || a.type === "talk" || a.type === "pick" || a.type === "draw" || a.type === "challenge" ? `${subject}.${d}` : d;
}
