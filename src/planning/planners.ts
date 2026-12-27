import type { KeyStage } from "@/activities/requirements";
import { h1, p, page, table, write, type Block } from "@/office/blocks";
import { lessonParts } from "./guide";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const SUBJECTS: Record<KeyStage, string[]> = {
  eyfs: ["Sounds and letters", "Books and stories", "Drawing and early writing", "Counting and shapes", "The world around us", "Art and making", "Music and moving", "Feelings and friends"],
  ks1: ["Phonics and reading", "Writing", "Maths", "Science", "History", "Geography", "Art and making", "Music and PE", "Computing, RE and PSHE"],
  ks2: ["Maths", "Reading", "Writing and spelling", "Science", "History", "Geography", "Language", "Art and making", "Music and PE", "Computing, RE and PSHE"],
  ks3: ["Maths", "Reading", "Writing", "Science", "History", "Geography", "Language", "Computing", "Art, design and music", "PE, RE and PSHE"],
  ks4: ["Maths", "English language", "English literature", "Science", "Chosen subject 1", "Chosen subject 2", "Chosen subject 3", "Practice papers", "PE, health and life skills"],
};

const BLOCKS: Record<KeyStage, string[]> = {
  eyfs: ["Early morning", "Mid-morning", "Before lunch", "After lunch", "Books today"],
  ks1: ["First lesson", "Second lesson", "Third lesson", "Fourth lesson", "Afternoon", "Reading"],
  ks2: ["First lesson", "Second lesson", "Third lesson", "Before lunch", "Afternoon", "Reading"],
  ks3: ["First lesson", "Second lesson", "Third lesson", "After lunch", "Late afternoon", "Own reading or project"],
  ks4: ["First lesson", "Second lesson", "Third lesson", "After lunch", "Late afternoon", "Quiz myself on"],
};

const REVIEW: Record<KeyStage, string[]> = {
  eyfs: ["What did they play at most?", "New words, sounds or numbers I heard them use", "What made them laugh? What upset them?"],
  ks1: ["What can they do now that they couldn't on Monday?", "What needs another go? (sounds, words, sums)", "What made them proud? What upset them?"],
  ks2: ["What can they do now that they couldn't on Monday?", "What needs another go?", "What did they enjoy? What did they avoid?"],
  ks3: ["What do they know or do better now?", "What needs another look?", "Their view: what worked and what didn't?"],
  ks4: ["What do they know or do better now?", "Topics to go back to, and when", "Their view: how is the workload, and how are they?"],
};

// Shares the page between the rows, so each planner stays on one sheet of A4.
const rowHeight = (points: number, rows: number) => Math.min(46, Math.floor(points / rows));
const older = (ks: KeyStage) => ks === "ks3" || ks === "ks4";
const blank = (n: number, cols: number) => Array.from({ length: n }, () => Array.from({ length: cols }, () => ""));

function year(ks: KeyStage): Block[] {
  const rows = SUBJECTS[ks];
  return [
    h1("Year overview"),
    p("School year: ____________   Name: ______________________"),
    p("One topic in each box, in a few words. Leave gaps. Fill in only the first half-term for certain, and use pencil for the rest."),
    table(["Subject", "Half-term 1", "Half-term 2", "Half-term 3", "Half-term 4", "Half-term 5", "Half-term 6"], [["Dates", ...Array(6).fill("")], ...rows.map((s) => [s, ...Array(6).fill("")]), ["Trips and big days", ...Array(6).fill("")]], [1.7, 1, 1, 1, 1, 1, 1], rowHeight(345, rows.length + 2)),
    write(ks === "ks4" ? "Exam dates and entry deadlines" : "Three things we'd love to be true by the end of the year", 3),
  ];
}

function month(ks: KeyStage): Block[] {
  return [
    h1("Month planner"),
    p("Month: ______________________"),
    p("Put in days off, appointments, clubs and trips first. Then see how many days are really left."),
    table(["Week starting", "Mon", "Tue", "Wed", "Thu", "Fri", "Weekend"], blank(5, 7), [1.3, 1, 1, 1, 1, 1, 1], 48),
    table(["What we'll learn this month", "How I'll know they've got it"], (ks === "eyfs" ? ["Sounds and books:", "Numbers:", "The world:", "Making and moving:"] : ["Maths:", "English:", "Topic 1:", "Topic 2:"]).map((s) => [s, ""]), [1, 1], 40),
    table(["To buy, borrow or print", "To book or arrange"], [["", ""]], [1, 1], 70),
  ];
}

function week(ks: KeyStage): Block[] {
  return [
    h1("Week planner"),
    p("Week starting: ______________________   This week's topic: ______________________"),
    p("Write a title in each box, not a whole lesson. Leave at least one box empty. You'll need it."),
    table(["", ...DAYS], BLOCKS[ks].map((s) => [s, ...DAYS.map(() => "")]), [1, 1.3, 1.3, 1.3, 1.3, 1.3], 62),
    table(["Get ready before Monday", "Come back to from last week", older(ks) ? "What they'll plan or do alone" : "Something just for fun"], [["", "", ""]], [1, 1, 1], 110),
  ];
}

function lesson(ks: KeyStage): Block[] {
  return [
    h1("Lesson planner"),
    p("Subject: __________________   Date: ____________   How long: ________"),
    table(["By the end, they'll be able to ...", "Things to get ready"], [["", ""]], [3, 2], 46),
    table(["Part", "What I'll say and do", "What they'll do"], lessonParts(ks).map(([part, minutes]) => [`${part} (${minutes})`, "", ""]), [1.3, 2.4, 2], 52),
    table(["If it's too hard, I'll ...", "If it's too easy, I'll ..."], [["", ""]], [1, 1], 48),
    table(["How did it go? What will I come back to?"], [[""]], [1], 56),
  ];
}

function unit(ks: KeyStage): Block[] {
  return [
    h1("Unit planner"),
    p("Subject: __________________   Unit: ____________________________   Weeks: ________"),
    table(["By the end, they'll be able to ...", "What they already know about this"], [["", ""]], [1, 1], 56),
    p("Plan the last lesson first: how will they show what has stuck? Then work back to the smallest first step."),
    table(["Lesson", "One main idea", ks === "eyfs" ? "What we'll play, make or do" : "What they'll do", "Things to get"], ["1", "2", "3", "4", "5", "Last: what has stuck?"].map((n) => [n, "", "", ""]), [0.8, 2, 2.2, 1.3], 54),
    table(["New words to teach", "Books, videos and places", "Curriculum codes"], [["", "", ""]], [1, 1.2, 1], 80),
  ];
}

function weekReview(ks: KeyStage): Block[] {
  return [
    h1("How did it go? Our week"),
    p("Week starting: ______________________"),
    p("Five minutes on Friday. A few words in each box is plenty."),
    ...REVIEW[ks].map((q) => write(q, 2)),
    table(["Subject", "What we did", "Got it, nearly, or not yet"], blank(5, 3), [1.2, 3, 1.4], 24),
    write("Learning that happened outside lessons", 2),
    write("One thing I'll change next week", 2),
  ];
}

function halfTerm(ks: KeyStage): Block[] {
  return [
    h1("Half-term review"),
    p("From: ____________   To: ____________"),
    p(older(ks) ? "Fill this in together. Look through their work first, and compare something from week 1 with something from now." : "Look through their work and photos first. Compare something from week 1 with something from now."),
    table(["Subject", "What they can do now", "What to come back to", "Next step"], SUBJECTS[ks].map((s) => [s, "", "", ""]), [1.4, 2, 1.8, 1.5], rowHeight(350, SUBJECTS[ks].length)),
    table(["What helped them learn?", "How are they in themselves? (sleep, friends, mood)"], [["", ""]], [1, 1], 60),
    table([older(ks) ? "What they want to change" : "In their own words: the best bit", "What I'll keep, stop or start"], [["", ""]], [1, 1], 60),
  ];
}

function reading(ks: KeyStage): Block[] {
  return [
    h1("Reading log"),
    p(
      older(ks)
        ? "Anything counts: novels, audiobooks, articles, set books, graphic novels."
        : ks === "ks2"
          ? "Anything counts: stories, comics, fact books, audiobooks, and books you read to them."
          : "Books you read to them count just as much as books they read to you.",
    ),
    table(["Date", "Title and writer", older(ks) ? "Pages" : "Who read?", older(ks) ? "What I thought, or a line worth keeping" : "What they said about it"], blank(16, 4), [0.9, 2.6, 0.9, 2.8], 34),
  ];
}

function trip(ks: KeyStage): Block[] {
  return [
    h1("Trip planner"),
    p("Where: ______________________________   Date: ____________"),
    table(["Before we go", "Notes"], [["Why this trip? One thing to find out", ""], ["Opening times, cost and booking", ""], ["How we'll get there and back", ""], ["Toilets, food, quiet space, steps or ramps", ""], ["Bring: medicine, allergy kit, water, snacks, spare clothes, charged phone", ""], ["If we get separated, we will ...", ""]], [2, 3], 38),
    table([ks === "eyfs" ? "Three things to spot" : "Three things to look for or ask", "Drawings, notes and tickets"], [["", ""]], [1, 1.4], 150),
    table(["Afterwards: what do they remember most?", ks === "eyfs" || ks === "ks1" ? "What could we make, draw or play next?" : "What could we read, write or make next?"], [["", ""]], [1, 1], 80),
  ];
}

export function blankPlanners(ks: KeyStage): Block[] {
  const pages = [year, month, week, lesson, unit, weekReview, halfTerm, reading, trip];
  return pages.flatMap((make, i) => (i ? [page, ...make(ks)] : make(ks)));
}
