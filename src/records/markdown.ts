import { subjectName } from "@/activities/subjects";
import { niceDate } from "@/lib/dates";
import { REVIEW_SECTIONS, WEEK_SECTIONS, sectionFor, type Report, type ReportEvidence } from "./report";

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };
const MOOD: Record<string, string> = { green: "ready", amber: "wobbly", red: "not great" };
const STATUS: Record<string, string> = { done: "Done", partly: "Partly", skipped: "Skipped", planned: "Not done" };

export function cleanName(s: string): string {
  return s
    .replace(/[\\/:*?"<>|#^[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function evidenceNames(items: ReportEvidence[]): Map<string, string> {
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const e of items) {
    const what = cleanName(e.caption || "photo") || "photo";
    const stem = `${e.date} ${subjectName(e.subject)} - ${what}`;
    const ext = EXT[e.mime] ?? "bin";
    let name = `${stem}.${ext}`;
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${stem} (${i}).${ext}`;
    used.add(name.toLowerCase());
    out.set(e.id, name);
  }
  return out;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const cell = (s: string) => s.replace(/\|/g, "/").replace(/\n+/g, " ");
const score = (r: number, t: number) => (t ? `${r}/${t} first go` : "");

export function reportFileName(r: Report): string {
  return r.kind === "week" ? `${r.from} Week log - ${cleanName(r.child.name)}.md` : `${cleanName(r.title)} Review - ${cleanName(r.child.name)}.md`;
}

export function reportMarkdown(r: Report, names: Map<string, string>): string {
  const out: string[] = [];
  const fm = r.kind === "week" ? ["type: week", `week_commencing: ${r.from}`] : ["type: half-term-review", `term: "${r.title}"`, `from: ${r.from}`, `to: ${r.to}`];
  out.push("---", ...fm, `child: "${r.child.name}"`, "status: done", "source: Slate & Chalk", "---");
  out.push(r.kind === "week" ? `# ${r.child.name}: week commencing ${niceDate(r.from, { day: "numeric", month: "long", year: "numeric" })}` : `# ${r.child.name}: ${r.title} review`, "");

  const done = r.days.flatMap((d) => d.lessons).filter((l) => l.status === "done");
  out.push(
    `${plural(done.length, "lesson", "lessons")} done over ${plural(r.days.filter((d) => d.lessons.some((l) => l.status === "done")).length, "day", "days")}, ${plural(r.evidence.length, "piece", "pieces")} of evidence, ${plural(r.reading.length, "reading log entry", "reading log entries")}, ${plural(r.activities.length, "activity", "activities")}.`,
    "",
  );

  if (r.subjects.length) {
    out.push("| Subject | Lessons done | Minutes |", "|---|---|---|");
    for (const s of r.subjects) out.push(`| ${subjectName(s.subject)} | ${s.done} of ${s.planned} | ${s.minutes || ""} |`);
    out.push("");
  }

  const sections = r.kind === "week" ? WEEK_SECTIONS : REVIEW_SECTIONS;
  if (r.kind === "half_term") {
    for (const s of REVIEW_SECTIONS) {
      out.push(`## ${s.id === "voice" ? `${r.child.name}'s voice` : s.name}`);
      const ls = done.filter((l) => s.subjects !== null && s.subjects.length && sectionFor(l.subject) === s.id);
      const other = s.id === "other" ? done.filter((l) => sectionFor(l.subject) === "other") : [];
      for (const l of [...ls, ...other]) out.push(`- ${l.date} ${subjectName(l.subject)}: ${l.title}${l.total ? ` (${score(l.right, l.total)})` : ""}`);
      if (s.id === "wellbeing") {
        for (const a of r.activities) out.push(`- ${a.happenedOn} ${a.title}${a.minutes ? ` (${a.minutes} min)` : ""}`);
      }
      if (r.notes[s.id]) out.push("", r.notes[s.id]);
      out.push("");
    }
  } else {
    for (const s of sections) if (r.notes[s.id]) out.push(`## ${s.name}`, r.notes[s.id], "");
    out.push("## Daily log");
    for (const d of r.days) {
      out.push(`### ${niceDate(d.date, { weekday: "long", day: "numeric", month: "long" })}`);
      if (d.checkIn) out.push(`Morning check-in: ${MOOD[d.checkIn] ?? d.checkIn}.`, "");
      if (d.lessons.length) {
        out.push("| Subject | Lesson | How it went | Feeling |", "|---|---|---|---|");
        for (const l of d.lessons) out.push(`| ${subjectName(l.subject)} | ${cell(l.title)} | ${[STATUS[l.status] ?? l.status, score(l.right, l.total)].filter(Boolean).join(", ")} | ${l.mood ? (MOOD[l.mood] ?? l.mood) : ""} |`);
      }
      if (d.notes) out.push("", d.notes);
      out.push("");
    }
  }

  if (r.secured.length) {
    out.push("## Curriculum");
    for (const s of r.secured) out.push(`- ${s.code} (${s.status === "secure" ? "secure" : "taught"}): ${s.text}`);
    out.push("");
  }
  if (r.trouble.length) out.push("## Worth another go", r.trouble.map((t) => t.item).join(", "), "");
  if (r.reading.length) {
    out.push("## Reading", "| Date | Book | How |", "|---|---|---|");
    for (const b of r.reading) out.push(`| ${b.readOn} | ${cell(b.title)}${b.author ? ` (${cell(b.author)})` : ""} | ${b.mode === "child" ? "On their own" : b.mode === "together" ? "Read together" : "Read to them"} |`);
    out.push("");
  }
  if (r.activities.length && r.kind === "week") {
    out.push("## Trips, clubs and activities");
    for (const a of r.activities) out.push(`- ${a.happenedOn} ${a.title}${a.minutes ? ` (${a.minutes} min)` : ""}${a.notes ? `: ${a.notes}` : ""}`);
    out.push("");
  }
  if (r.evidence.length) {
    out.push("## Evidence");
    for (const e of r.evidence) {
      const n = names.get(e.id)!;
      out.push(e.mime.startsWith("image/") ? `![[${n}|350]]` : `- [[${n}]]`);
    }
    out.push("");
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}
