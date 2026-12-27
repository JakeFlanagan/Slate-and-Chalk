import { FIELDS, TYPE_NAME, boxProblem, fromBoxes, toBoxes, type Boxes } from "@/activities/builder";
import { activitySchema, describePackErrors, type Activity, type ActivityType } from "@/activities/schema";
import { SUBJECT_IDS, SUBJECT_NAMES, type SubjectId } from "@/activities/subjects";

const TYPES = Object.keys(TYPE_NAME) as ActivityType[];
const plain = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z]+/g, " ").trim();

export const typeLabel = (t: ActivityType) => TYPE_NAME[t].replace(/ \(.*\)/, "");

export function typeFrom(label: string): ActivityType | null {
  const want = plain(label);
  return TYPES.find((t) => t === want || plain(TYPE_NAME[t]) === want) ?? null;
}

const SUBJECT_WORDS: Record<string, SubjectId> = {
  english: "writing",
  literacy: "writing",
  spelling: "writing",
  grammar: "writing",
  handwriting: "writing",
  numeracy: "maths",
  math: "maths",
  mathematics: "maths",
  topic: "history",
  "religious education": "re",
  "r.e.": "re",
  rve: "re",
  rme: "re",
  "design and technology": "dt",
  "design technology": "dt",
  "d&t": "dt",
  ict: "computing",
  "physical education": "pe",
  rse: "pshe",
  rshe: "pshe",
  mfl: "languages",
  french: "languages",
  spanish: "languages",
  german: "languages",
  welsh: "languages",
};

export function subjectFrom(s: string): SubjectId | null {
  const w = s.trim().toLowerCase();
  return SUBJECT_IDS.find((id) => id === w || SUBJECT_NAMES[id].toLowerCase() === w) ?? SUBJECT_WORDS[w] ?? null;
}

export const HOW_TO_FILL: Record<ActivityType, string> = {
  flash: "One card on each line.",
  words: "One word on each line. Put / between the sounds and tapping the word shows them.",
  sentences: "One sentence on each line.",
  timer: "The text to read.",
  spell: "One word on each line, with / between the sounds.",
  paper: "Start each line with Say: (for you to read out), Starter: (a way to begin a sentence) or Check: (something to check at the end). Leave it empty for free writing.",
  pad: "One question on each line, with = and the answer at the end. Answers are whole numbers up to 100. For counting, use a picture: 🍎 x 9",
  numberline: "One number line on each line: where it starts and ends, a colon, then the missing numbers.",
  choose: "One question on each line. Put | between the question and each answer, and * after the right answer.",
  sort: "One group on each line, two to four groups: its name, a colon, then what goes in it with commas between.",
  talk: "One question on each line, up to eight.",
  pick: "One card on each line, two to twelve, with | and a picture after it if you like. Add Pick: 2 for how many to choose, and Say: for the sentence to finish.",
  draw: "One drawing on each line, up to four.",
  challenge: "What to go and do.",
  info: "Text to read. Start a line with - to make it a bullet point.",
};

export const EXAMPLE: Record<ActivityType, string> = {
  flash: FIELDS.flash[0].example!,
  words: FIELDS.words[0].example!,
  sentences: FIELDS.sentences[0].example!,
  timer: FIELDS.timer[0].example!,
  spell: FIELDS.spell[0].example!,
  paper: "Starter: My favourite animal is\nCheck: Capital letter at the start\nCheck: Full stop at the end",
  pad: FIELDS.pad[0].example!,
  numberline: FIELDS.numberline[0].example!,
  choose: FIELDS.choose[0].example!,
  sort: FIELDS.sort[0].example!,
  talk: FIELDS.talk[0].example!,
  pick: "Dragon | 🐉\nCastle | 🏰\nBoat | ⛵\nPick: 2\nSay: In my story it is",
  draw: FIELDS.draw[0].example!,
  challenge: FIELDS.challenge[0].example!,
  info: "Today we're looking at the seasons.\n- Spring\n- Summer\n- Autumn\n- Winter",
};

const rows = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
const labelled = (label: string, s: string) => rows(s).map((l) => `${label}: ${l}`);

export function cellFromActivity(a: Activity): string {
  const b = toBoxes(a);
  if (a.type === "words") return a.fred ? b.items : `${b.items}\nSounds: no`;
  if (a.type === "paper") return [...labelled("Say", b.say), ...labelled("Starter", b.starters), ...labelled("Check", b.checklist)].join("\n");
  if (a.type === "pick") return [b.options, `Pick: ${b.count}`, `Say: ${b.detail}`].join("\n");
  if (a.type === "info") return [b.text, ...rows(b.bullets).map((l) => `- ${l}`)].filter(Boolean).join("\n");
  return b[FIELDS[a.type][0].name];
}

function split(text: string, labels: string[]): { rest: string[]; by: Record<string, string[]> } {
  const by: Record<string, string[]> = Object.fromEntries(labels.map((l) => [l, []]));
  const rest: string[] = [];
  for (const l of rows(text)) {
    const label = labels.find((x) => l.toLowerCase().startsWith(`${x.toLowerCase()}:`));
    if (label) by[label].push(l.slice(label.length + 1).trim());
    else rest.push(l);
  }
  return { rest, by };
}

const padSize = (biggest: number) => Math.max(10, Math.min(100, Math.ceil(biggest / 10) * 10));

function boxesFromCell(type: ActivityType, text: string): Boxes {
  switch (type) {
    case "words": {
      const { rest, by } = split(text, ["Sounds"]);
      return { items: rest.join("\n"), fred: /^n/i.test(by.Sounds[0] ?? "") ? "" : "yes" };
    }
    case "paper": {
      const { rest, by } = split(text, ["Say", "Starter", "Check"]);
      const checks = [...by.Check, ...rest];
      return { say: by.Say.join(" "), starters: by.Starter.join("\n"), checklist: (checks.length ? checks : ["Capital letter at the start", "Full stop at the end", "I read it back and it makes sense"]).join("\n") };
    }
    case "pick": {
      const { rest, by } = split(text, ["Pick", "Say"]);
      return { options: rest.join("\n"), count: by.Pick[0] ?? "2", detail: by.Say.join(" ") };
    }
    case "info": {
      const all = rows(text);
      const isPoint = (l: string) => /^[-*\u2022]\s*/.test(l);
      return { text: all.filter((l) => !isPoint(l)).join("\n"), bullets: all.filter(isPoint).map((l) => l.replace(/^[-*\u2022]\s*/, "")).join("\n") };
    }
    case "pad":
      return { items: text, max: String(padSize(Math.max(0, ...rows(text).map((l) => Number(/=\s*(\d+)$/.exec(l)?.[1] ?? /[x×]\s*(\d+)$/i.exec(l)?.[1] ?? 0))))) };
    case "numberline":
      return { lines: text, max: String(padSize(Math.max(0, ...rows(text).flatMap((l) => (l.split(":")[1] ?? "").split(/[,\s]+/).map(Number).filter(Number.isFinite))))) };
    default:
      return { [FIELDS[type][0].name]: text };
  }
}

export function activityFromCells(id: string, c: { type: string; title: string; prompt: string; content: string }): { activity?: Activity; problem?: string } {
  const type = c.type.trim() ? typeFrom(c.type) : "info";
  if (!type) return { problem: `"${c.type}" isn't an activity type. Use one from the Activity types sheet.` };
  const content = c.content || (type === "info" || type === "challenge" ? c.prompt : "");
  const boxes = boxesFromCell(type, content);
  const problem = boxProblem(type, boxes);
  if (problem) return { problem };
  const r = activitySchema.safeParse({
    ...fromBoxes(type, boxes),
    id,
    type,
    title: c.title || (type === "info" ? "What to do" : typeLabel(type)),
    prompt: c.prompt && c.prompt !== content ? c.prompt : undefined,
  });
  return r.success ? { activity: r.data } : { problem: describePackErrors(r.error)[0] };
}
