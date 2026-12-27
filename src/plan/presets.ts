import type { KeyStage } from "@/activities/requirements";
import type { SubjectId } from "@/activities/subjects";

export type PresetBlock = { days: number[]; at: string; min: number; kind: "lesson" | "break" | "routine"; subject?: SubjectId; label?: string };

const WEEKDAYS = [1, 2, 3, 4, 5];

export const KS1_WEEK: PresetBlock[] = [
  { days: WEEKDAYS, at: "09:00", min: 25, kind: "lesson", subject: "phonics" },
  { days: WEEKDAYS, at: "09:25", min: 10, kind: "break", label: "Movement break" },
  { days: WEEKDAYS, at: "09:35", min: 30, kind: "lesson", subject: "maths" },
  { days: WEEKDAYS, at: "10:05", min: 25, kind: "break", label: "Snack and outside play" },
  { days: WEEKDAYS, at: "10:30", min: 20, kind: "lesson", subject: "reading" },
  { days: WEEKDAYS, at: "10:50", min: 20, kind: "lesson", subject: "writing" },
  { days: WEEKDAYS, at: "11:10", min: 10, kind: "break", label: "Movement break" },
  { days: [1, 4], at: "11:20", min: 30, kind: "lesson", subject: "science" },
  { days: [2], at: "11:20", min: 30, kind: "lesson", subject: "history" },
  { days: [3], at: "11:20", min: 30, kind: "lesson", subject: "geography" },
  { days: [5], at: "11:20", min: 30, kind: "lesson", subject: "re" },
  { days: WEEKDAYS, at: "11:50", min: 10, kind: "routine", label: "Story time" },
  { days: WEEKDAYS, at: "12:00", min: 60, kind: "routine", label: "Lunch and free play" },
  { days: [1], at: "13:00", min: 45, kind: "lesson", subject: "art" },
  { days: [2], at: "13:00", min: 45, kind: "lesson", subject: "pe" },
  { days: [3], at: "13:00", min: 30, kind: "lesson", subject: "music" },
  { days: [4], at: "13:00", min: 45, kind: "lesson", subject: "dt" },
  { days: [5], at: "13:00", min: 20, kind: "lesson", subject: "pshe" },
  { days: [5], at: "13:20", min: 20, kind: "lesson", subject: "computing" },
  { days: WEEKDAYS, at: "14:00", min: 75, kind: "routine", label: "Out of the house" },
];

const lesson = (days: number[], at: string, min: number, subject: SubjectId, label?: string): PresetBlock => ({ days, at, min, kind: "lesson", subject, ...(label ? { label } : {}) });
const pause = (at: string, min: number, label: string, days = WEEKDAYS): PresetBlock => ({ days, at, min, kind: "break", label });
const routine = (at: string, min: number, label: string, days = WEEKDAYS): PresetBlock => ({ days, at, min, kind: "routine", label });

const EYFS_WEEK: PresetBlock[] = [
  lesson(WEEKDAYS, "09:15", 15, "phonics", "Sounds and rhymes"),
  pause("09:30", 30, "Free play"),
  lesson(WEEKDAYS, "10:00", 15, "maths", "Counting and number play"),
  pause("10:15", 45, "Snack and outside play"),
  lesson(WEEKDAYS, "11:00", 15, "reading", "Share a book"),
  lesson(WEEKDAYS, "11:15", 10, "writing", "Drawing and early writing"),
  pause("11:25", 20, "Free play"),
  lesson([1], "11:45", 15, "science", "Look closely at nature"),
  lesson([2], "11:45", 15, "music", "Singing and instruments"),
  lesson([3], "11:45", 15, "geography", "Places near us"),
  lesson([4], "11:45", 15, "history", "Then and now"),
  lesson([5], "11:45", 15, "pshe", "Feelings and friends"),
  routine("12:00", 60, "Make lunch together and eat"),
  lesson([1, 4], "13:00", 25, "pe", "Run, climb and balance"),
  lesson([2], "13:00", 25, "art", "Paint and make"),
  lesson([3], "13:00", 25, "dt", "Build or cook"),
  lesson([5], "13:00", 25, "music", "Songs and dancing"),
  routine("13:30", 60, "Out of the house or free play"),
];

const KS2_WEEK: PresetBlock[] = [
  lesson(WEEKDAYS, "09:00", 45, "maths"),
  pause("09:45", 15, "Movement break"),
  lesson(WEEKDAYS, "10:00", 40, "writing", "Writing and spelling"),
  pause("10:40", 20, "Snack and outside play"),
  lesson(WEEKDAYS, "11:00", 30, "reading"),
  pause("11:30", 5, "Stretch"),
  lesson([1, 4], "11:35", 45, "science"),
  lesson([2], "11:35", 45, "history"),
  lesson([3], "11:35", 45, "geography"),
  lesson([5], "11:35", 45, "re"),
  routine("12:20", 60, "Lunch and free time"),
  lesson([1], "13:20", 30, "languages"),
  lesson([1], "13:50", 30, "music"),
  lesson([2], "13:20", 60, "pe"),
  lesson([3], "13:20", 60, "art"),
  lesson([4], "13:20", 60, "dt"),
  lesson([5], "13:20", 30, "computing"),
  lesson([5], "13:50", 30, "pshe"),
  routine("14:20", 20, "Quiet reading, their own choice"),
  routine("14:40", 45, "Out of the house, clubs or hobbies"),
];

const KS3_WEEK: PresetBlock[] = [
  lesson(WEEKDAYS, "09:30", 45, "maths", "Maths: together, then on their own"),
  pause("10:15", 15, "Break"),
  lesson([1, 3], "10:30", 45, "reading", "Reading a whole book"),
  lesson([2, 4, 5], "10:30", 45, "writing"),
  pause("11:15", 20, "Snack and fresh air"),
  lesson([1, 3, 5], "11:35", 50, "science"),
  lesson([2], "11:35", 50, "history"),
  lesson([4], "11:35", 50, "geography"),
  routine("12:25", 60, "Lunch and free time"),
  lesson([1, 4], "13:25", 40, "languages"),
  lesson([2], "13:25", 40, "computing"),
  lesson([3], "13:25", 40, "re"),
  lesson([5], "13:25", 40, "pshe"),
  pause("14:05", 10, "Break"),
  lesson([1, 4], "14:15", 45, "pe"),
  lesson([2], "14:15", 60, "art"),
  lesson([3], "14:15", 60, "dt"),
  lesson([5], "14:15", 40, "music"),
  routine("15:15", 30, "Own reading or project"),
];

const KS4_WEEK: PresetBlock[] = [
  lesson([1, 2, 3, 5], "09:30", 50, "maths"),
  lesson([4], "09:30", 50, "maths", "Maths: exam questions and corrections"),
  pause("10:20", 15, "Break"),
  lesson([1, 3], "10:35", 50, "writing", "English language and writing"),
  lesson([2, 4], "10:35", 50, "reading", "English literature"),
  lesson([5], "10:35", 50, "writing", "English: exam questions and corrections"),
  pause("11:25", 20, "Snack and fresh air"),
  lesson([1, 2, 3, 4], "11:45", 50, "science"),
  lesson([5], "11:45", 50, "science", "Science: exam questions and corrections"),
  routine("12:35", 60, "Lunch and free time"),
  lesson([1, 4], "13:35", 50, "history", "History, or another chosen subject"),
  lesson([2, 5], "13:35", 50, "geography", "Geography, or another chosen subject"),
  lesson([3], "13:35", 50, "languages"),
  pause("14:25", 10, "Break"),
  lesson([1, 4], "14:35", 45, "pe"),
  lesson([2], "14:35", 45, "computing"),
  lesson([3], "14:35", 45, "re"),
  lesson([5], "14:35", 45, "pshe"),
  routine("15:20", 30, "Quiz themselves on this week's work"),
];

const WEEKS: Record<KeyStage, PresetBlock[]> = { eyfs: EYFS_WEEK, ks1: KS1_WEEK, ks2: KS2_WEEK, ks3: KS3_WEEK, ks4: KS4_WEEK };

export function suggestedWeek(ks: KeyStage): PresetBlock[] {
  return WEEKS[ks];
}

export const WEEK_SUMMARY: Record<KeyStage, string> = {
  eyfs:
    "Short, playful bits of learning with plenty of free play between them. Sounds, counting, a shared book and drawing or early writing every day. Nature, places, then and now, feelings, music, art, making and moving about are spread over the week.",
  ks1: "Phonics, maths, reading and writing every morning. Science twice a week; history, geography, RE, art, design and technology, music, computing, PE and PSHE once each. Breaks, story time, lunch, and time out of the house every afternoon.",
  ks2: "Maths, writing and reading every morning. Science twice a week; history, geography, RE, a language, music, PE, art, design and technology, computing and PSHE once each. Breaks, lunch, quiet reading, and time for clubs or getting out.",
  ks3: "Maths and English every morning, with some of the work done on their own. Science three times a week; a language and PE twice; history, geography, RE, art, design and technology, music, computing and PSHE once each. It starts a little later, as teenagers often need the sleep.",
  ks4: "Maths, English and science every day, with exam questions built in. Two chosen subjects twice a week (history and geography are there to hold the place, so swap in your own), PE twice, and a language, computing, RE and PSHE once each. The last half hour is for them to quiz themselves.",
};
