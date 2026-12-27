export const SUBJECT_INFO = {
  phonics: { name: "Phonics", themed: "var(--subj-phonics)", hex: "#e57b9a" },
  reading: { name: "Reading", themed: "var(--subj-phonics)", hex: "#e8919f" },
  writing: { name: "Writing", themed: "var(--subj-writing)", hex: "#9a74d6" },
  maths: { name: "Maths", themed: "var(--subj-maths)", hex: "#5b9bd8" },
  science: { name: "Science", themed: "var(--subj-science)", hex: "#5fae7a" },
  history: { name: "History", themed: "var(--subj-history)", hex: "#e0a050" },
  geography: { name: "Geography", themed: "var(--subj-science)", hex: "#6fbf9a" },
  re: { name: "RE", themed: "#c98a6b", hex: "#d99a7a" },
  art: { name: "Art", themed: "var(--subj-writing)", hex: "#c48ad8" },
  dt: { name: "Design and technology", themed: "#b39a6b", hex: "#c9b083" },
  music: { name: "Music", themed: "var(--subj-writing)", hex: "#b58fe0" },
  computing: { name: "Computing", themed: "#5aa3b3", hex: "#7ab8c6" },
  pe: { name: "PE", themed: "var(--subj-science)", hex: "#7cc48f" },
  pshe: { name: "PSHE", themed: "#d88fb0", hex: "#e2a6c1" },
  languages: { name: "Languages", themed: "#7d8fd6", hex: "#98a7e0" },
  other: { name: "Other", themed: "var(--subj-other)", hex: "#a7b0ab" },
} as const;

export type SubjectId = keyof typeof SUBJECT_INFO;
export const SUBJECT_IDS = Object.keys(SUBJECT_INFO) as [SubjectId, ...SubjectId[]];

export const subjectName = (s: string | null | undefined) => (s && s in SUBJECT_INFO ? SUBJECT_INFO[s as SubjectId].name : (s ?? "Other"));
export const subjectColour = (s: string | null | undefined) => SUBJECT_INFO[(s && s in SUBJECT_INFO ? s : "other") as SubjectId].themed;
export const subjectHex = (s: string | null | undefined) => SUBJECT_INFO[(s && s in SUBJECT_INFO ? s : "other") as SubjectId].hex;

export const SUBJECT_NAMES: Record<string, string> = Object.fromEntries(Object.entries(SUBJECT_INFO).map(([k, v]) => [k, v.name]));
export const SUBJECT_COLOURS: Record<string, string> = Object.fromEntries(Object.entries(SUBJECT_INFO).map(([k, v]) => [k, v.themed]));
