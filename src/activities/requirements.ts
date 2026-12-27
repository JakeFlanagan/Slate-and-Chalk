import type { SubjectId } from "./subjects";

export type Tier = "essential" | "recommended" | "optional";
export type KeyStage = "eyfs" | "ks1" | "ks2" | "ks3" | "ks4";
export type Region = "england" | "wales" | "scotland" | "northern_ireland";

export const TIERS: { id: Tier; name: string; blurb: string }[] = [
  { id: "essential", name: "Essential", blurb: "Literacy and numeracy. Hard to show a suitable education without them." },
  { id: "recommended", name: "Recommended", blurb: "What schools must teach at this stage. Councils often use it as a yardstick." },
  { id: "optional", name: "Optional", blurb: "Worth doing if it suits your child; nobody expects it at this stage." },
];

export const LEGAL_NOTE =
  "No subject is a legal requirement in home education. The duty is an efficient, full-time education suitable to your child's age, ability, aptitude and any special needs.";

type Rule = { tier: Tier; inSchool: string };

const LITERACY: Rule = { tier: "essential", inSchool: "Core subject (English)" };
const NUMERACY: Rule = { tier: "essential", inSchool: "Core subject" };

function england(ks: KeyStage, s: SubjectId): Rule {
  if (ks === "eyfs") {
    if (s === "phonics" || s === "reading" || s === "writing") return { tier: "essential", inSchool: "EYFS specific area: literacy" };
    if (s === "maths") return { tier: "essential", inSchool: "EYFS specific area: mathematics" };
    if (s === "other" || s === "languages" || s === "computing" || s === "re") return { tier: "optional", inSchool: s === "re" ? "Taught in Reception by most schools" : "Not part of the EYFS" };
    return { tier: "recommended", inSchool: "Part of an EYFS area of learning" };
  }
  switch (s) {
    case "phonics":
      return ks === "ks1" ? LITERACY : { tier: "optional", inSchool: "Taught up to about age 7, then only to fill gaps" };
    case "reading":
    case "writing":
      return LITERACY;
    case "maths":
      return NUMERACY;
    case "science":
      return { tier: "recommended", inSchool: "National Curriculum core subject" };
    case "re":
      return { tier: "recommended", inSchool: "Statutory in schools, outside the National Curriculum (local agreed syllabus)" };
    case "pshe":
      return {
        tier: "recommended",
        inSchool: ks === "ks1" || ks === "ks2" ? "Relationships and health education are statutory in primary schools" : "Relationships, sex and health education are statutory",
      };
    case "languages":
      return ks === "ks1" ? { tier: "optional", inSchool: "Not taught in KS1; statutory from KS2" } : { tier: "recommended", inSchool: "National Curriculum foundation subject" };
    case "dt":
    case "art":
    case "music":
      return ks === "ks4" ? { tier: "optional", inSchool: "Optional at KS4 (GCSE choice)" } : { tier: "recommended", inSchool: "National Curriculum foundation subject" };
    case "history":
    case "geography":
      return ks === "ks4" ? { tier: "optional", inSchool: "Optional at KS4 (GCSE choice)" } : { tier: "recommended", inSchool: "National Curriculum foundation subject" };
    case "computing":
    case "pe":
      return { tier: "recommended", inSchool: "National Curriculum foundation subject" };
    case "other":
      return { tier: "optional", inSchool: "" };
  }
}

function wales(ks: KeyStage, s: SubjectId): Rule {
  if (s === "phonics" || s === "reading" || s === "writing") return { tier: "essential", inSchool: "Mandatory in schools (English; Welsh too)" };
  if (s === "maths") return { tier: "essential", inSchool: "Area of learning: mathematics and numeracy" };
  if (s === "re") return { tier: "recommended", inSchool: "Religion, Values and Ethics: mandatory in schools" };
  if (s === "pshe") return { tier: "recommended", inSchool: "Relationships and Sexuality Education: mandatory in schools" };
  if (s === "languages") return { tier: "recommended", inSchool: "Welsh is mandatory in schools; other languages from age 7 in many" };
  if (s === "other") return { tier: "optional", inSchool: "" };
  return { tier: ks === "eyfs" ? "recommended" : "recommended", inSchool: "Part of a Curriculum for Wales area of learning" };
}

function scotland(_ks: KeyStage, s: SubjectId): Rule {
  if (s === "phonics" || s === "reading" || s === "writing") return { tier: "essential", inSchool: "Literacy across learning (Curriculum for Excellence)" };
  if (s === "maths") return { tier: "essential", inSchool: "Numeracy across learning (Curriculum for Excellence)" };
  if (s === "re") return { tier: "recommended", inSchool: "Religious and Moral Education: required in schools" };
  if (s === "languages") return { tier: "optional", inSchool: "Language learning (1+2) in schools" };
  if (s === "other") return { tier: "optional", inSchool: "" };
  return { tier: "recommended", inSchool: "Part of a Curriculum for Excellence area" };
}

function northernIreland(ks: KeyStage, s: SubjectId): Rule {
  if (s === "phonics" || s === "reading" || s === "writing") return { tier: "essential", inSchool: "Area of learning: language and literacy" };
  if (s === "maths") return { tier: "essential", inSchool: "Area of learning: mathematics and numeracy" };
  if (s === "re") return { tier: "recommended", inSchool: "Compulsory in schools (core syllabus)" };
  if (s === "languages") return { tier: ks === "ks3" || ks === "ks4" ? "recommended" : "optional", inSchool: ks === "ks3" || ks === "ks4" ? "Area of learning at KS3" : "Not required in primary" };
  if (s === "other") return { tier: "optional", inSchool: "" };
  return { tier: "recommended", inSchool: "Part of a Northern Ireland Curriculum area of learning" };
}

export function subjectRule(region: Region, ks: KeyStage, s: SubjectId): Rule {
  if (region === "wales") return wales(ks, s);
  if (region === "scotland") return scotland(ks, s);
  if (region === "northern_ireland") return northernIreland(ks, s);
  return england(ks, s);
}

type SchoolYear = { schoolYear: string | null; dateOfBirth: string | null };

// Reception and P1 are 0, Year 1 is 1. Read from the school year as typed ("Year 1", "Y3", "P2", "Reception") or,
// failing that, from the date of birth (England's 1 September cut-off).
// In Northern Ireland "Year 8" follows P7, so its numbers run one ahead.
export function yearOf(child: SchoolYear, region?: Region, today = new Date()): number | null {
  const y = (child.schoolYear ?? "").toLowerCase().trim();
  if (/reception|nursery|^r$|eyfs/.test(y)) return 0;
  const p = y.match(/^p\s*(\d+)/);
  if (p) return Number(p[1]) - 1; // Scottish/NI P1 is Reception age
  const s = y.match(/^s\s*(\d)/);
  if (s) return Number(s[1]) + 6; // Scottish S1 follows P7
  const n = y.match(/(?:year|^y)\s*(\d+)/);
  if (n) return Number(n[1]) - (region === "northern_ireland" ? 1 : 0);
  if (!child.dateOfBirth) return null;
  const dob = new Date(`${child.dateOfBirth}T00:00:00Z`);
  const startYear = today.getUTCMonth() >= 8 ? today.getUTCFullYear() : today.getUTCFullYear() - 1;
  const birthCohort = dob.getUTCMonth() >= 8 ? dob.getUTCFullYear() + 1 : dob.getUTCFullYear();
  return startYear - birthCohort - 4;
}

export function keyStageOf(child: SchoolYear, today = new Date(), region?: Region): KeyStage {
  const year = yearOf(child, region, today);
  return year === null ? "ks1" : byYear(year);
}

function byYear(year: number): KeyStage {
  if (year <= 0) return "eyfs";
  if (year <= 2) return "ks1";
  if (year <= 6) return "ks2";
  if (year <= 9) return "ks3";
  return "ks4";
}

export const KEY_STAGE_NAME: Record<KeyStage, string> = { eyfs: "Early years", ks1: "Key Stage 1", ks2: "Key Stage 2", ks3: "Key Stage 3", ks4: "Key Stage 4" };
