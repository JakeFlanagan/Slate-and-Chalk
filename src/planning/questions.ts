import type { KeyStage } from "@/activities/requirements";

export type ChildQuestion = { topic: string; question: string; help: string };

const q = (topic: string, question: string, help: string): ChildQuestion => ({ topic, question, help });

const LEARNING: Record<KeyStage, ChildQuestion[]> = {
  eyfs: [
    q("Reading", "Which letters and sounds do they know, and do they enjoy being read to?", "For example: knows s, a, t and the first letter of their name. Will sit for two picture books at bedtime. Loves joining in with rhymes."),
    q("Writing", "How do they hold a pencil, and what do they like to draw or write?", "For example: holds a chunky crayon in a fist, draws faces, makes marks and says it is a shopping list, can write their name with help."),
    q("Maths", "How far can they count, and can they count a small group of things without losing track?", "Put out seven buttons and ask how many. Note what happens. For example: says numbers to 12, counts 5 objects correctly, muddles after that."),
    q("Talking and listening", "How well do they talk, listen and follow a simple instruction?", "For example: speaks in full sentences, can follow two steps such as get your shoes and wait by the door, hard to understand when excited."),
  ],
  ks1: [
    q("Reading", "What can they read now, and what do they find hard?", "Name a book they can read with only a little help. Say which letter sounds they are sure of and which trip them up, such as sh, ai or igh."),
    q("Writing", "What can they write on their own?", "For example: their name, single words, one sentence, or a few sentences. Mention pencil grip, letters written backwards, and whether they like writing."),
    q("Maths", "How far can they count, and can they add and take away?", "For example: counts to 50, adds two small groups with buttons, knows pairs that make 10, not sure about taking away."),
    q("Other subjects", "What do they already know about, and what do they love finding out?", "For example: knows a lot about animals, has never used a map, asks about how things work all day."),
  ],
  ks2: [
    q("Reading", "What are they reading now, and do they understand it?", "Name a recent book. After a page, can they tell you what happened and why? Say if they read easily but don't follow it, or follow well but read slowly."),
    q("Writing", "How much can they write on their own, and what holds them back?", "For example: writes half a page with good ideas, weak spelling, forgets full stops, gets a sore hand, or finds it hard to start."),
    q("Maths", "Which times tables do they know, and which maths do they avoid?", "For example: knows 2s, 5s and 10s, adds in columns, has not met fractions, gets upset by division."),
    q("Other subjects", "What have they covered in science, history and geography, and what has stuck?", "A rough list is fine: has done plants and the Romans, never done electricity, remembers a lot about volcanoes."),
  ],
  ks3: [
    q("Reading", "What do they read by choice, and can they explain what a writer is hinting at?", "Name one or two recent books, articles or comics. Say if they avoid reading, read slowly, or lose the thread in longer texts."),
    q("Writing", "Can they plan and write a page in clear paragraphs?", "For example: good ideas but one long paragraph, spells well, avoids commas, much happier typing."),
    q("Maths", "Where are the gaps: tables, fractions, negative numbers, percentages, algebra?", "Ask them to rate each one green, amber or red. Gaps from primary years are common and worth fixing first."),
    q("Other subjects", "What did they last study in science, history, geography and languages?", "Topics and rough dates are enough. Note anything they'd like to carry on with, and anything they dropped with relief."),
  ],
  ks4: [
    q("Subjects and exams", "Which subjects are they aiming for, and are any exams planned?", "List each subject, the qualification, the exam board and course code if you know them, and the month of the exam. Write not decided yet if that's the case."),
    q("English", "How well do they write under time, and which set books have they read?", "For example: strong ideas, runs out of time, has read one Shakespeare play, has not started poetry."),
    q("Maths", "Which level are they working at, and which topics are weak?", "In many maths exams there is a lower level (often called Foundation) and a higher one (Higher). Give their most recent practice paper mark if they have one, then list weak topics."),
    q("Science", "Are they doing sciences separately or combined, and what have they covered?", "List the topics done in biology, chemistry and physics. Say if they have done any practical work and what you can do at home."),
  ],
};

const CONCENTRATE: Record<KeyStage, string> = {
  eyfs: "Five to ten minutes on something you chose is normal at this age. Longer on something they chose is normal too.",
  ks1: "Ten to fifteen minutes is common at this age. Time them on an ordinary day, on something they don't choose.",
  ks2: "Fifteen to twenty-five minutes is common. Say if it changes between a subject they like and one they don't.",
  ks3: "Twenty-five to forty minutes is common. Say if they need music, silence, or a phone kept in another room.",
  ks4: "Thirty to fifty minutes is common. Say how long they can study without you sitting beside them.",
};

const GOALS: Record<KeyStage, string> = {
  eyfs: "Two or three is plenty. For example: put on their own coat, enjoy sharing books, count ten things, play happily with another child.",
  ks1: "Two or three is plenty. For example: read a short book alone, write a few sentences, feel brave about trying hard things.",
  ks2: "Two or three is plenty. For example: know their tables to 12, finish a whole chapter book, write a story they're proud of.",
  ks3: "Ask them first. For example: feel confident in algebra, read a book a month, plan their own Tuesday, learn to cook five meals.",
  ks4: "Ask them first. For example: the grades needed for a certain course, a full practice paper each month, two half days of work experience.",
};

export function childQuestions(ks: KeyStage): ChildQuestion[] {
  const older = ks === "ks3" || ks === "ks4";
  return [
    q("About them", "What are they like on a good day?", "Three or four sentences. What makes them laugh, what they're good at, what other people notice about them."),
    ...LEARNING[ks],
    q("Interests", "What could they talk about for an hour?", "Be exact: not animals but sharks and how they hunt. Interests are the easiest way into a hard subject."),
    q("Concentration", "How long can they work before they need a break, and when are they at their best?", CONCENTRATE[ks]),
    q("Upsets", "What upsets, worries or tires them, and what are the early signs?", "For example: being timed, loud places, getting something wrong, writing after lunch. Early signs might be going quiet, silliness or rubbing their eyes."),
    q("Calming", "What helps them feel better and come back to it?", "For example: a snack, ten minutes outside, a cuddle, being left alone, a joke, doing the next one together."),
    q("How they learn", "What helps something stick?", "For example: hearing it, seeing it, making it, moving about, explaining it to a brother or sister, doing a little every day."),
    q("Needs", "Do they have any special educational needs, disabilities or health conditions?", "Include anything you suspect but haven't had looked into. Say what already helps: larger print, movement breaks, a visual timetable, hearing aids in, sitting on the left."),
    q("Must avoid", "What must be avoided, such as allergies, foods, materials, topics or places?", "Be exact, because cooking, craft, outings and pets come into lessons. For example: nut allergy, latex, no videos about storms. Write none if there is nothing."),
    q("Friends and activities", "Who do they see, and what regular clubs or meet-ups do they have?", "Give the day and time so lessons can fit round them. Say if they'd like more company or less."),
    q("Teaching", "Who will be teaching, on which days, and what is each person confident or nervous about?", "For example: parent Monday to Thursday mornings, grandparent Friday. Good at cooking and history, nervous about maths."),
    q("Time", "Which days and hours can you really manage, and which days are off?", "Be kind to yourself: include work, appointments, other children, holidays, birthdays and festivals. Plan for the week you usually have."),
    q("Space", "Where can they work, and is there somewhere to go outside?", "For example: the kitchen table until 4, a bedroom floor, a shared garden, a park ten minutes' walk away."),
    q("Equipment", "What do you have: printer, computer or tablet, internet, books, art and maths things?", older ? "Mention a calculator, headphones, how much screen time is all right, and whether anyone else needs the computer in the day." : "Mention things to count with, paper, scissors and paint, and how much screen time is all right."),
    q("Budget and travel", "What can you spend each month, and how do you get about?", "Nothing is a fine answer. Say if you can get to a library, and whether you drive, walk or use the bus."),
    q("Days out", "Which places could you visit this year, and which do they already love?", "Museums, woods, a beach, a farm, a relative's workshop. Many are free. Note any booking or travel limits."),
    q("Family life", "Which beliefs, languages, festivals or family stories should be part of the year?", "For example: a second language at home, Diwali with grandparents, church on Sunday, a relative who worked on the railways."),
    q("Goals", older ? "What do they want from this year, and what do you want for them?" : "What would you love to be true by the end of the year?", GOALS[ks]),
    q("Anything else", "What else should a person planning their lessons know?", "For example: a new baby in spring, a recent move, a bad time at school, or a hobby that takes up every Saturday."),
  ];
}
