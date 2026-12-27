import type { KeyStage } from "@/activities/requirements";
import { bullets, h1, h2, h3, note, p, steps, table, type Block } from "@/office/blocks";

type Stage = {
  opening: string;
  day: string;
  subjects: [string, string][];
  order: string;
  parts: [string, string, string][];
  length: string;
  understood: string[];
  easier: string[];
  harder: string[];
  feedback: string[];
  back: string;
  badDay: string[];
  life: string[];
  reading: string[];
  records: string[];
  online: string;
  practical: string;
  twoAges: string;
};

const STAGE: Record<KeyStage, Stage> = {
  eyfs: {
    opening: "At this age, play is the learning. The short lessons in this pack are there to give the day a gentle shape and to make sure nothing important gets missed. If a lesson turns into a game about dinosaurs, that is a good day.",
    day: "About an hour to an hour and a half of short activities you lead, in bits of ten to fifteen minutes. The rest is play, books, food, fresh air and helping you.",
    order: "Start with talking, listening, rhymes and counting real things. Sounds and letters come next, then joining sounds into words. Writing comes last, because it needs strong hands and all of the above.",
    subjects: [
      ["Sounds and letters (phonics)", "First play with sounds, with no letters at all: I spy, rhymes, clapping parts of words. Then teach a few letter sounds a week, starting with ones that quickly make words, such as s, a, t, p, i, n. Say short sounds: mmm, not muh."],
      ["Reading", "Read to them every day, more than once if you can. Talk about the pictures. Let them turn pages, choose the book and hear their favourites again and again."],
      ["Drawing and early writing", "Build strong hands first: dough, climbing, cutting, threading. Then big marks, then shapes, then the letters of their name."],
      ["Maths", "Get the numbers to 5 really secure, then to 10. Count real things. Compare more, fewer and the same. Then talk about shapes, patterns, size and one more or one less."],
      ["The world", "Follow the seasons, your street, your family and whatever they ask about. A walk with a question in it is a science and geography lesson."],
      ["Art, music, making and moving", "A little of each every week. Let them explore first and show them how second. What they do matters more than what it looks like."],
      ["Feelings and friends", "Name feelings as they happen. Practise turns, waiting and putting on their own shoes. Plan time with other children."],
    ],
    parts: [
      ["Remember", "1 to 2 min", "Which sound did we find yesterday?"],
      ["Show", "2 min", "Watch me first. I touch one, I say one."],
      ["Together", "3 to 4 min", "Now let's do it at the same time."],
      ["Their turn", "3 to 5 min", "Can you show teddy how to do it?"],
      ["Check", "1 min", "How many are there? How do you know?"],
      ["Finish", "1 min", "You kept trying when that was tricky. Let's have a snack."],
    ],
    length: "Stop while they're still enjoying it. Ten happy minutes beat thirty cross ones.",
    understood: ["Ask them to show a toy how to do it.", "Try it with different things. If they can count 5 buttons, can they count 5 jumps?", "Watch them play. If a new word or number turns up on its own, it has gone in."],
    easier: ["Use fewer things: 3, not 5.", "Do the first part for them and let them finish.", "Make it bigger, with chalk outside or a whole-body game."],
    harder: ["Ask how they know.", "Hide one and ask what's missing.", "Let them be the teacher."],
    feedback: ["You touched every one as you counted. That's how you got it right.", "That was hard, and you had another go.", "Let's try that one together."],
    back: "Come back to the same sounds and numbers most days, in a different game each time. Little children love doing things again.",
    badDay: ["Read three books under a blanket.", "Have a bath with cups and jugs.", "Walk to the shop and count buses."],
    life: ["Cooking: count spoons, smell and stir, talk about hot and cold.", "Washing: pair the socks, sort by colour and size.", "Shopping: find three round things, or something starting with b.", "Getting dressed: first, next, last."],
    reading: ["Two or three books a day, at any time that works. Bedtime counts.", "Stop now and then to ask: what do you think will happen?", "Let them see you reading too."],
    records: ["A photo or two a week, with a line about what they said or did.", "A list of books you've read together.", "The date they first did something, such as wrote their name."],
    online: "Stay beside them for anything on a screen. Watch it yourself first, turn off autoplay, and keep it short.",
    practical: "Stay within arm's reach for water, scissors, cooking and climbing. Keep small things, batteries and magnets away from children who still put things in their mouth. Cut round foods such as grapes into quarters, lengthways.",
    twoAges: "Give the older child a real job: reading the story aloud, laying out the counters, being the shopkeeper. Give a baby or toddler their own version, such as a pan and spoon.",
  },
  ks1: {
    opening: "Reading comes first at this age. Phonics, being read to and talking make every other subject possible. Maths is next. The rest of the week can be full of making, exploring and stories.",
    day: "About two to three hours in short lessons of fifteen to thirty minutes, mostly in the morning, with a break between each. One to one, you get through far more than you'd expect.",
    order: "Reading and phonics first, then maths, then writing. Follow the order in the curriculum list for those three, because each step rests on the one before. In science, history and geography the order matters much less, so follow the seasons, trips and their questions.",
    subjects: [
      ["Phonics", "Every day. Practise old sounds, teach one new one, read words with it, spell words with it, then read a sentence. Use books that match the sounds they know, so that they can work the words out."],
      ["Reading", "They read to you for ten minutes. You read to them for longer, from books that are too hard for them alone. That is where new words come from."],
      ["Writing", "Say it, write it, read it back. Start with one good sentence. Handwriting is a separate five minutes, with a few letters at a time that move the same way, such as c, a, d, o."],
      ["Maths", "Use real things, then pictures, then numbers on paper. Get adding, taking away and numbers to 20 very secure before going to 100. Then tens and ones, the 2, 5 and 10 times tables, halves and quarters, money and time."],
      ["Science", "Look, sort, test, talk. Plants and seasons through the year; bodies, animals and materials whenever you like. Let them guess before you find out."],
      ["History and geography", "Start close to home: family, toys, your street. Then one or two big stories from the past, a map of the UK, and the names of the seas and oceans."],
      ["Everything else", "Art, music, PE, computing, beliefs, and feelings and safety once a week each is plenty. Join them to your topic if that helps."],
    ],
    parts: [
      ["Remember", "2 to 3 min", "Tell me a pair that makes 10. And another."],
      ["Show", "3 to 5 min", "Watch and listen. I'll say what I'm thinking."],
      ["Together", "5 to 7 min", "You do the first bit, I'll do the next."],
      ["On their own", "5 to 8 min", "Have a go. I'm right here if you need me."],
      ["Check", "2 min", "Which one was hardest? Show me how you did it."],
      ["Finish", "1 min", "You used your fingers to check. That was a good idea."],
    ],
    length: "Fifteen to thirty minutes in all. Get up and move before the next one.",
    understood: ["Ask them to teach it to you, and make a mistake for them to spot.", "Give one more question that looks a bit different.", "Try it again tomorrow with no reminder. If it's still there, move on."],
    easier: ["Use objects or fingers. They aren't cheating.", "Give smaller numbers, or fewer words.", "You write, they say it. Then they aren't fighting two hard things at once."],
    harder: ["Ask: is there another way? Have you found them all?", "Ask them to make up a question for you.", "Ask for because at the end of an answer."],
    feedback: ["Every sentence has a full stop. That makes it easy to read.", "This one isn't right yet. Can you find where it went wrong?", "Last week you couldn't read that word."],
    back: "Start each lesson with something from yesterday, something from last week and something from last month. Two minutes is enough.",
    badDay: ["Read to them and call it a day.", "Bake something and let them measure.", "Play a board game or cards. It's maths and taking turns."],
    life: ["Cooking: weigh, pour, read the recipe, set the timer.", "Shopping: find the price, count coins, tick off the list.", "Walks: collect leaves, read signs, draw the route home.", "Post: write a real card to a real person."],
    reading: ["Ten minutes of them reading, fifteen of you reading. Make it cosy, not a test.", "If they get stuck, wait, then say: what sounds can you see? Then tell them the word if they need it.", "If they stumble on more than about one word in ten, the book is too hard for today. You read it to them."],
    records: ["One piece of writing and one page of maths a fortnight, with the date.", "Photos of models, trips and experiments with a line of explanation.", "Books read, and sounds they now know."],
    online: "Use a shared screen in a shared room. Sit with them for searches and videos. Teach them this: if something feels odd or scary, stop and tell me, and you won't be in trouble.",
    practical: "Stay beside them for scissors, cooking, glue and water. You handle heat, glass and sharp knives. Tie back long hair, wash hands afterwards, and check for allergies before food or craft.",
    twoAges: "Teach phonics and maths one at a time, while the other child plays, draws or listens to a story. Do science, history, art and read-aloud together.",
  },
  ks2: {
    opening: "This is a lovely age to teach. They can follow an idea for longer, they ask good questions, and they still like doing things with you. The big jobs are reading easily, knowing times tables by heart, and writing clearly.",
    day: "Three to four hours of lessons of thirty to forty-five minutes, with the hardest work first. Afternoons suit art, science, sport and getting out. Lessons for a seven year old are shorter than for an eleven year old.",
    order: "Follow the curriculum order in maths, because each step needs the last. In English, keep reading and writing linked: read a kind of writing first, then write one. In the other subjects, pick three to six topics for the year in each and give them enough time to be interesting.",
    subjects: [
      ["Maths", "Place value (what each digit is worth) first, then adding and taking away, then times tables, dividing, fractions, decimals and percentages. Do shape, measuring and graphs between the big number topics. Practise tables for five minutes a day until they know them up to 12 x 12."],
      ["Reading", "A whole book at a time, not just extracts. Ask what happened, why, and how you can tell. If reading is still slow, spend ten minutes a day rereading an easy page aloud until it flows. If they can't sound words out, go back to phonics without any shame."],
      ["Writing", "Read an example, notice what makes it work, plan, draft, improve. One finished piece every two or three weeks is better than a page a day. Teach spelling and one point of grammar in short bursts, then use them in real writing."],
      ["Science", "Living things, materials, forces, light, sound, electricity and space, spread over four years. Try to do something real in every topic: grow it, build it, measure it."],
      ["History", "Put everything on one long timeline on the wall. Ask how do we know, as well as what happened. Take early Britain in date order if you can, and add one ancient civilisation at a time."],
      ["Geography", "Maps in every topic. Learn the continents, oceans and UK places early, then rivers, mountains, weather and how people live."],
      ["A language", "Little and often. Ten minutes three times a week does more than an hour on Friday. Songs, greetings, numbers and talking about yourself come first."],
      ["Everything else", "Art, design, music, computing, PE, beliefs, and health and relationships about once a week, or in blocks. A whole afternoon of making once a fortnight often works better than half an hour a week."],
    ],
    parts: [
      ["Remember", "5 min", "Three quick questions: one from yesterday, one from last week, one from last month."],
      ["Show", "5 to 8 min", "I'll do one and talk through every step. Stop me if you're lost."],
      ["Together", "8 to 10 min", "What should I do first? Why?"],
      ["On their own", "10 to 15 min", "Do these four. I'll come back in ten minutes."],
      ["Check", "3 to 5 min", "Convince me that's right."],
      ["Finish", "2 min", "Tell me one thing you know now that you didn't this morning."],
    ],
    length: "Thirty to forty-five minutes. If it's going well, let it run. If it isn't, stop at a small success.",
    understood: ["Ask them to explain it as if you were six.", "Show them a wrong answer and ask what the mistake is.", "Give a question that needs the idea but doesn't look like the examples.", "Ask again in a week."],
    easier: ["Go back to things they can touch: counters, folded paper, a drawn bar.", "Break the task into three steps and cover up the last two.", "Give the start of a sentence, or let them speak and you type."],
    harder: ["Ask: does that always work? Can you find one where it doesn't?", "Take away a piece of information and ask what they'd need to know.", "Use the idea in a real problem at home."],
    feedback: ["Your opening makes me want to read on. The middle jumps, so what happened between these two bits?", "The method is right. Check the tables in line two.", "You got that by going slowly. Do the same with the next one."],
    back: "Keep a small pile of question cards. When they get one right, it goes back a week, then a month. When they miss one, it stays on top.",
    badDay: ["An audiobook and something to do with their hands.", "A documentary, and one interesting fact each at dinner.", "A long walk with a map and a flask."],
    life: ["Cooking: double the recipe, or halve it, which is fractions.", "Money: plan a cheap meal and compare prices per 100 g.", "Trips: they read the map and the timetable.", "Fixing things: measure, plan, make, mend."],
    reading: ["Twenty minutes of their own book each day, with a free choice. Comics and fact books count.", "Carry on reading aloud to them, even though they can read. Pick books just beyond what they'd manage alone.", "Talk about it on a walk. Avoid a quiz after every chapter."],
    records: ["One piece of work per subject each half-term, dated, with a first draft next to a final one now and then.", "A list of books, topics, trips and clubs.", "Short notes after each unit: what stuck, what to come back to."],
    online: "Keep devices in shared rooms and set up child settings on your internet and each app. Agree that they don't share their name, address, photos or passwords. Teach them to check a fact in two places. Tell them they can always show you something that worries them.",
    practical: "Read the instructions all the way through first, and try the experiment yourself. An adult handles heat and sharp blades until you've taught them how. Use batteries and never mains electricity. Never look at the sun.",
    twoAges: "Share the topic and change the task. Both hear about the Romans. The younger one draws and labels a soldier, and the older one writes a letter home from the wall. Teach maths separately.",
  },
  ks3: {
    opening: "Your job begins to change here, from teaching everything to teaching some of it and coaching the rest. It is fine not to know the answer. Learning something next to your child shows them how it's done.",
    day: "About three and a half to four hours of lessons, plus their own reading and projects. Many teenagers do better starting a little later. Let them plan part of the week themselves.",
    order: "Look for gaps first. A few weeks spent on fractions, spelling or slow reading will pay you back all year. Then follow the curriculum order in maths and languages, and go topic by topic in everything else. If you think they may take exams at 16, keep maths, English and science steady now.",
    subjects: [
      ["Maths", "Check times tables, fractions and negative numbers first. Then algebra, ratio and percentages, straight-line graphs, angles and area, and chance and averages. Give mixed practice, so they have to choose the method."],
      ["Reading", "Two or three whole books together over the year, one play, some poems, and good articles. Talk about why a writer chose this word or this order. Every opinion needs a line from the text to back it up."],
      ["Writing", "One long piece a month, planned, drafted and improved. Mix stories, arguments, letters and reports. Teach the grammar their own writing needs next."],
      ["Science", "Biology, chemistry and physics, a topic at a time. Useful starting points are cells, particles, and energy and forces, because so much rests on them. Do safe practical work at home, and watch videos of the rest."],
      ["History", "Follow big questions over long stretches of time, such as who held power and how it changed. Compare two sources on the same event and ask why they differ."],
      ["Geography", "Pair a process with a real place: rivers with a named river, cities with a named city. Use maps and data every time."],
      ["Languages", "Short daily practice, and speaking each week with someone who knows the language. Learn whole useful sentences, not just lists of words."],
      ["Computing, art, design, music, PE", "Let them go deeper in one or two they love, and keep the others ticking over in blocks."],
      ["Beliefs, health and relationships", "Honest conversations, little and often. Side by side in the car or washing up is easier than face to face."],
    ],
    parts: [
      ["Remember", "5 min", "Without looking, write down everything you remember from last time."],
      ["Show", "8 to 10 min", "Here's one worked all the way through. What did I do at this step, and why?"],
      ["Together", "8 to 10 min", "You talk, I'll write."],
      ["On their own", "15 to 20 min", "Do these, then check them against the answers and mark where it went wrong."],
      ["Check", "5 min", "What would you tell someone who got this wrong?"],
      ["Finish", "2 min", "What needs another look next week?"],
    ],
    length: "Forty to fifty minutes, and no more than two heavy lessons in a row.",
    understood: ["Ask for an explanation with no notes.", "Give a question that mixes today's idea with an old one.", "Ask for their own example, and one that doesn't fit.", "Ask how sure they are, out of ten, before they check. Being very sure and wrong is the most useful thing to find."],
    easier: ["Give a finished example next to the new question.", "Cut the amount, not the thinking: three good questions, not twelve.", "Watch a different explanation of the same idea. Sometimes it just needs other words."],
    harder: ["Remove the hints and the steps.", "Ask them to argue the other side.", "Set a project with no single right answer."],
    feedback: ["The argument is clear. The second reason needs proof. Where could you find some?", "You've made the same slip three times. What is it?", "I disagree, but you've backed it up well."],
    back: "Put ten minutes of mixed old questions in the week, every week. Let them build their own set of quiz cards.",
    badDay: ["Swap the day for something practical: cook, build, fix, draw.", "Do one small thing well, then stop.", "Get out of the house. Talking is easier when you're walking."],
    life: ["A budget and a menu for the family for two days.", "Plan a trip by public transport, with times and costs.", "Follow one news story for a month in two different places.", "Volunteer, help a neighbour, or shadow someone at work."],
    reading: ["Thirty minutes a day of something they chose.", "Read the same book as them and compare notes.", "If they've gone off reading, try audiobooks, short books, graphic novels, or articles about what they love."],
    records: ["Two or three strong pieces per subject each term, chosen by them, with a line on why.", "Books, projects, courses, clubs and trips, with dates.", "A short review each half-term, written together: what went well, what's next."],
    online: "Talk more than you block. Cover group chats, strangers, sharing pictures, money tricks, faked images and what gets posted about other people. Agree on times when phones are away, for you too. Make sure they know you will help first and ask questions later.",
    practical: "Plan the risks together before any experiment: what could go wrong, and what will we do about it? Wear goggles. Never mix cleaning products. Leave strong acids, open flames in small rooms and mains electricity to a proper lab.",
    twoAges: "Let the older one work alone for the first half of the lesson while you teach the younger, then swap. Once a week, let them teach something to the younger one. It's the best revision there is.",
  },
  ks4: {
    opening: "Exams may be the aim, but they don't have to take over. Choose fewer subjects and do them properly. Your main jobs are to keep the plan realistic, keep them well, and find help with the parts you can't teach.",
    day: "Around four hours of focused work, with some of it alone, plus thirty minutes of quizzing. More hours don't always mean more learning. Sleep, food, friends and exercise are part of the plan.",
    order: "Start from the exam date, if there is one, and work backwards. Aim to finish new content two to three months before, so there is time to practise. Follow the order in the course outline unless you have a reason not to, and mix in old topics from the first month.",
    subjects: [
      ["Choosing", "Maths and English come first, as most next steps ask for them. Add science, then a few subjects they like or need. Between five and eight in all is a lot of work at home, and fewer is fine. Check what the college or course they want asks for."],
      ["Maths", "Try a practice paper early to find the weak topics. Fix the basics first: fractions, percentages, ratio, solving equations. Then graphs, trigonometry (sides and angles of triangles), chance and statistics. Do mixed questions every week."],
      ["English language", "Practise reading unseen texts and writing to a time limit. The skills are the same each time: point, short quotation, and what the words do."],
      ["English literature", "Read the whole book once for the story. Then go back slowly for people, themes and key moments. Learn short quotations, ten or so for each text to begin with."],
      ["Science", "Combined science covers biology, chemistry and physics in one course. Separate sciences go further in each. Learn the required practicals, the equations and the exact key words."],
      ["Chosen subjects", "Before you begin, check whether there is coursework, a speaking test or practical work, and find an exam centre that will take it. Some subjects are much harder to arrange outside school."],
      ["Everything else", "Keep PE, health, relationships, beliefs, money and careers in the week, even in short bursts. A hobby is worth protecting."],
    ],
    parts: [
      ["Remember", "5 to 10 min", "Quiz yourself on last week's cards. No peeking."],
      ["Learn", "10 to 15 min", "Read it, watch it or let me show you. Then close it and tell me the main points."],
      ["Together", "10 min", "Let's do one exam question and talk through every step."],
      ["On their own", "15 to 20 min", "Now two more, with a timer."],
      ["Mark", "5 to 10 min", "Use the mark scheme. Where did the marks go, and why?"],
      ["Finish", "2 min", "Write one card for the thing you got wrong."],
    ],
    length: "About fifty minutes, then a real break away from the desk.",
    understood: ["Can they do a question they haven't seen before, without notes?", "Can they explain why a wrong answer is wrong?", "Can they still do it three weeks later?", "Do their marks on that topic hold up in a mixed paper?"],
    easier: ["Go back to the topic below it. Trouble with equations is often trouble with negative numbers.", "Use a half-finished answer for them to complete.", "Do the question with no time limit first. Speed comes later."],
    harder: ["Set the last, hardest questions on a paper.", "Ask them to write a question and its mark scheme.", "Read or watch something beyond the course and connect it."],
    feedback: ["You lost two marks for no units. That's an easy fix.", "This paragraph explains the word really well. Do that in the next one too.", "That's five marks up on last month, on the same kind of question."],
    back: "Go back to each topic after a week, a month and a term. Testing yourself works much better than reading notes again, even though it feels harder.",
    badDay: ["Do one set of quiz cards, then stop.", "Watch a film of a set book.", "Take the day off and move the work. One day never decides a grade."],
    life: ["Read a payslip, a bill and a rental advert together.", "Cook a week of simple meals to a budget.", "Fill in a real form or application, or write a CV.", "Find work experience, volunteering or a weekend job."],
    reading: ["Twenty minutes a day of something that isn't for an exam.", "Read news and opinion pieces, and argue about them.", "Listen to set books as audio while following the text."],
    records: ["Marks from practice papers, with the date and the topics lost.", "Course codes, exam entries, deadlines and receipts, all in one folder.", "Best pieces of work, certificates, and notes of work experience and volunteering, for applications."],
    online: "Talk about what they post and who can see it, private messages, scams, gambling and pressure to share images. Use trusted sites for revision, check that notes match their own course, and keep the phone in another room while they work.",
    practical: "Do kitchen experiments only with safe instructions, goggles and an adult nearby. Never seal a container that makes gas, and never mix cleaning products. For anything else, use video, or ask a college, tutor or home education group about lab time.",
    twoAges: "Give them a quiet space and fixed times when they won't be interrupted. Save your help for a set slot each day. Don't make them the regular childminder, but do let them join the fun things.",
  },
};

export function lessonParts(ks: KeyStage): [part: string, minutes: string, say: string][] {
  return STAGE[ks].parts;
}

export function teachingGuide(ks: KeyStage): Block[] {
  const s = STAGE[ks];
  const older = ks === "ks3" || ks === "ks4";
  return [
    h1("Teaching at home: a friendly guide"),
    p(s.opening),
    p("You don't need to be a teacher. You know this child better than any teacher could, you can go at their speed, and you can stop and come back tomorrow. Read this once, try a week, then read it again."),
    note("If you only do three things: read every day, do a little maths most days, and talk about everything else."),

    h2("How to use this pack"),
    p("Plan from big to small, and only plan the next small bit in detail."),
    steps(
      "The child. Fill in About your child in the workbook. Ten honest minutes here will save you hours. Tell the truth about a normal week, not a perfect one.",
      "The year. On Year plan, write a rough topic for each subject in each half-term (a block of about six weeks). A few words is enough: fractions, or the Romans. Expect it to change.",
      "The month. Pick the units (a unit is a short run of lessons on one topic). Note anything to buy or borrow, and days when you'll be out.",
      "The week. Look at the timetable, see how many lessons there really are, and give each one a title and an aim.",
      "The lesson. Write what you'll show, what they'll do, and how you'll check. Half a page is plenty.",
    ),
    p("Start with just the first two weeks. You will learn more about how your child works from ten real lessons than from a month of planning. Then plan the next two weeks, using what you noticed."),
    p("Leave one day in ten empty. Things will spill over, someone will be ill, and the sun will come out."),

    h2("What a day looks like at this age"),
    p(s.day),
    p("School days include lining up, waiting and sharing one teacher between thirty children. You have none of that, so don't try to copy the hours."),

    h2("What to teach, and in what order"),
    p(s.order),
    table(["Subject", "Where to start and how to go on"], s.subjects, [2, 6]),
    p("Not sure what they already know? Pick a goal from the curriculum list that you think is easy for them and try it. Move forward until it gets a little hard. Start there."),

    h2("Planning a unit"),
    p("A unit is three to six lessons (sometimes more) that build on each other. The example units in this pack show what a finished one looks like."),
    steps(
      "Finish this sentence: \"By the end, they'll be able to ...\" Make it something you could see or hear.",
      "Decide how you'll check. Write that last lesson first.",
      "List what they need to know to get there. Put it in order, smallest step first.",
      "Turn each step into one lesson with one main idea.",
      "Add something to make, do or visit.",
      "Look at the Things needed column and gather it all before you begin.",
    ),
    p("A weak aim is \"learn about plants\". A strong one is \"name four parts of a plant and say what each part does\"."),

    h2("The parts of a good lesson"),
    p("Most good lessons have the same shape. You don't have to say the names of the parts, and you can skip one when it's not needed."),
    table(["Part", "How long", "What you might say"], s.parts.map(([part, time, say]) => [part, time, `"${say}"`]), [1.4, 1.2, 4.5]),
    p(s.length),
    h3("Showing it well"),
    bullets(
      "Do one yourself first, slowly, and say your thoughts aloud: \"I'm not sure here, so I'll check.\"",
      "Use one clear example, then a second that is a little different.",
      "Teach new words before they need them. Say it, explain it, use it, get them to use it.",
      "Ask, then wait. Count to five in your head. Silence often means thinking.",
    ),

    h2("Have they understood?"),
    p('"Do you understand?" nearly always gets a yes. Try these instead.'),
    bullets(...s.understood),
    h3("If they haven't"),
    steps(
      "Stay calm and keep it light. Say: \"This is tricky, and I don't think I explained it well. Let's try another way.\"",
      "Find the last bit they could do. Go back to it.",
      "Show it differently: with objects, a picture, a story or a real example.",
      "Do one together, then let them try one.",
      "If it still isn't working, stop. Try again in two days. Sleep helps more than a fourth explanation.",
    ),
    p("If the same thing is still stuck after two or three weeks, something underneath it is probably missing. Go back a step, or a year. Nobody is behind at home. They are just where they are."),

    h2("Making it easier or harder"),
    p("Aim for work they can get mostly right with some effort. If everything is right, it's too easy. If more than about one in three is wrong, it's too hard for today."),
    h3("Easier"),
    bullets(...s.easier),
    h3("Harder"),
    bullets(...s.harder),

    h2("Saying useful things about their work"),
    p("\"Well done\" is kind, but it doesn't tell them what to do again. Say exactly what worked, then give one thing to try next. Do it while the work is still in front of you."),
    bullets(...s.feedback.map((f) => `"${f}"`)),
    p("Pick one or two mistakes to fix, not all of them. Correcting every spelling teaches a child to write less."),

    h2("Making it stick"),
    p("Everyone forgets most of a new thing within days. That's normal. Remembering it just as it starts to fade is what makes it last."),
    p(s.back),
    table(["When", "What to do"], [
      ["Next day", "Two or three quick questions at the start"],
      ["Next week", "One question mixed in with others"],
      ["Next month", "A short quiz, or use it in a new topic"],
      ["End of term", "They teach it to someone, or make a poster from memory"],
    ], [1.5, 5]),

    h2("Reading, every single day"),
    bullets(...s.reading),

    h2("When the day goes wrong"),
    p("It will, for every family. Tears, shouting or a blank stare mean the lesson is over, not that you've failed. Say: \"Let's stop. We'll try again another time.\" Then do one of these."),
    bullets(...s.badDay),
    p("Before you try again, check the simple things: hungry, tired, too hot, too hard, too long, worried about something? Look after yourself too. If most days are going wrong for weeks, plan less, get outside more, and talk to another home educating family, your GP or a support group."),
    p("If you lose your temper, say sorry. Seeing an adult put things right is a lesson as well."),

    h2("Everyday life counts"),
    p("Some of the best learning won't look like a lesson. Write it down when it happens."),
    bullets(...s.life),
    p("Use what they love. A child who is mad about trains can do timetables, maps, engines, the history of the railways and a story set on the night sleeper. For days out, pick one thing to find out before you go, enjoy the day, and talk about it on the way home. You don't need a worksheet."),

    h2("Children who learn differently"),
    p("This may be why you're home educating. You can shape everything around your child, so do."),
    bullets(
      "Trust what you see. If sitting still is hard, let them stand, bounce, or learn on the floor.",
      "Keep the day predictable. Show the plan in words or pictures, and warn them before a change: \"Five more minutes, then we'll stop.\"",
      "Give one instruction at a time, and say it the same way if you repeat it.",
      "If writing is the barrier, take it out. They can talk, type, draw, build or record.",
      "For a child who finds reading hard: clear, larger print, more space on the page, extra time, and audio beside the text. Short daily practice still matters.",
      "For a child who finds it hard to concentrate: very short tasks, movement between them, a clear finish line, and fewer things on the table.",
      "For an autistic child: clear, exact words, no surprises where you can help it, quiet and low light if they need it, and their deep interests as the way in.",
      "For a child who panics at being asked: offer choices, use a lighter touch, and leave things out for them to find.",
      "If they are recovering from a hard time at school, rest comes first. Weeks of play, reading and sleep are time well spent.",
    ),
    p("Every child is different, and these are only places to start. Your child and the professionals who know them are the best guides. If you're worried about sight, hearing, speech or learning, ask your GP."),

    h2("Teaching two ages at once"),
    bullets(
      s.twoAges,
      "Start the day together with a story, a song or a chat about the plan.",
      "Give each child ten to twenty minutes of just you. The other one has a job they can do alone.",
      "Keep a box of quiet things that only comes out when you're busy with someone else.",
    ),

    h2("What to keep"),
    p("Five minutes at the end of the week is enough. You're keeping enough to see progress and remember what you've done."),
    bullets(...s.records),
    p("When you teach from the app, it keeps a record of the lessons and answers as you go. Photos of paper work can go in too."),

    h2("Staying safe"),
    h3("Online"),
    p(s.online),
    h3("Practical work and trips"),
    p(s.practical),
    p("Check for allergies before any cooking, craft or animal visit. On trips, carry a phone, water and any medicine, and agree what to do if you get separated."),

    h2("Your first two weeks"),
    steps(
      `Week 1: keep it light. Do reading and maths each day${older ? ", let them choose one other subject" : ", with one other subject"}, and stop early.`,
      "At the end of week 1, write down three things you noticed: what they enjoyed, what was too hard, and when they were at their best.",
      "Week 2: add the other subjects a few at a time. Move the hardest subject to their best time of day.",
      "At the end of week 2, change the timetable to fit real life, then plan the next two weeks.",
    ),
    p("You'll get some of it wrong and fix it, just like they will."),
  ];
}

const CHECKLIST: Record<KeyStage, string[]> = {
  eyfs: [
    "There is one small thing to learn, and I can say it in a few words.",
    "It feels like play, and they get to move, touch or make something.",
    "I have everything ready before I call them over.",
    "We start with something they already know.",
    "I show them first, then we do it together, then they have a go.",
    "Each part lasts only a few minutes.",
    "I know how to make it easier if they get stuck.",
    "They do more of the talking and doing than I do.",
    "I'll know they've got it when I see or hear them do it.",
    "It ends while they're still happy.",
  ],
  ks1: [
    "There is one main thing to learn, and I can say it in one sentence.",
    "It follows on from something they already know, and starts with a quick reminder.",
    "I have everything ready, and I've tried any test or activity myself.",
    "I show one clear example before they start.",
    "We do some together before they do any alone.",
    "There is something to touch, draw or move.",
    "It's broken into short parts, with no more than about ten minutes on any one.",
    "I have an easier version and a harder one up my sleeve.",
    "They'll show me at the end that they can do it without help.",
    "It ends with something they did well.",
  ],
  ks2: [
    "The aim says what they'll be able to do, not just what we'll cover.",
    "It starts with a few questions on earlier work.",
    "I've checked the facts and answers myself.",
    "New words are explained before they're needed.",
    "I show it step by step, saying what I'm thinking.",
    "We do some together, and only then do they work alone.",
    "There is enough practice, and not all of it looks the same.",
    "I know the likely mistakes, and what I'll do about them.",
    "I have a way to make it easier and a way to stretch it.",
    "At the end they show or explain it with no help.",
  ],
  ks3: [
    "The aim says what they'll be able to do or explain by the end.",
    "It starts with remembering, with no notes.",
    "It builds on what they know, and I've checked that they do know it.",
    "There is a full worked example they can look back at.",
    "They have to think, not just copy or fill in gaps.",
    "They work alone for a good part of it, and check their own answers.",
    "There's something to discuss, test, make or argue about.",
    "I know where they're likely to go wrong.",
    "There is a next step if it's easy and a way back if it's hard.",
    "It ends with what stuck and what needs another look.",
  ],
  ks4: [
    "I know which part of the course outline this covers.",
    "It starts with quizzing on earlier topics, with no notes.",
    "The new idea is explained once clearly, with a worked example.",
    "They put it into their own words before moving on.",
    "They answer at least one real exam question, if they're taking exams.",
    "They mark it with the mark scheme and find where marks were lost.",
    "Most of the time is spent doing, not reading or highlighting.",
    "The mistakes go on a card or list to come back to.",
    "The date for looking at this again is in the plan.",
    "There's a proper break afterwards.",
  ],
};

export function lessonChecklist(ks: KeyStage): string[] {
  return CHECKLIST[ks];
}
