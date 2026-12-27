import type { KeyStage } from "@/activities/requirements";
import type { SubjectId } from "@/activities/subjects";

export type KitNeed = "Must have" | "Useful" | "Nice to have";
export type KitItem = { subject: SubjectId | "general"; item: string; why: string; cheaper: string; need: KitNeed };

type Row = [KitItem["subject"], string, string, string, KitNeed];
const M = "Must have" as const;
const U = "Useful" as const;
const N = "Nice to have" as const;

const EVERYONE: Row[] = [
  ["general", "Plenty of plain and lined paper", "For everything from sums to story maps.", "Use the backs of old letters and packaging. Supermarket own-brand printer paper is usually the cheapest.", M],
  ["general", "A box or basket for this week's things", "Lessons start sooner when nobody is hunting for a pencil.", "A shoebox or washing-up bowl.", U],
  ["general", "A folder or box for finished work", "Shows progress, and gives you records without extra effort.", "A cereal box cut down. Photos on your phone work for models and big paintings.", M],
  ["general", "A small whiteboard and pen", "Mistakes wipe away, so children try more.", "A sheet of white paper inside a clear plastic wallet, wiped with a tissue.", U],
  ["general", "A clock everyone can see", "Helps you keep lessons short, and shows when the break is coming.", "A phone or oven timer.", U],
  ["general", "A library card for each person", "Free books, and often free e-books, audiobooks and events.", "Free to join. Many libraries can order a book in for you, though some charge a little.", M],
  ["general", "A way to print, now and then", "For planners, maps and worksheets.", "Libraries usually print for a small charge. Most things can be copied out by hand or done on screen.", U],
  ["general", "A first aid kit", "For cooking, craft, sport and days out.", "Plasters, wipes, a bandage and gloves in a tub. Check the dates once a year.", M],
];

const EYFS: Row[] = [
  ["phonics", "Letters they can touch and move", "Building words is easier than writing them at this age.", "Write letters on milk bottle tops or squares of card.", M],
  ["phonics", "A small bag of objects", "For sound games: find something that starts with s.", "A sock, a spoon, a toy pig, a pen. Use what is in the house.", U],
  ["reading", "Picture books, changed often", "Being read to builds the words they will need for reading.", "Borrow a stack from the library. Charity shops are cheap too.", M],
  ["reading", "Nursery rhymes and songs", "Rhyme helps children hear the sounds inside words.", "Sing the ones you know. Libraries often run free rhyme times.", M],
  ["writing", "Chunky crayons, pencils and chalk", "Easy to grip while hands are still growing stronger.", "Short, broken crayons are ideal, because they encourage a good grip.", M],
  ["writing", "Dough or clay", "Squashing and rolling builds the hand strength needed for writing.", "Make dough from flour, salt, water and a little oil. It is very salty, so don't let them eat it, and keep it away from pets.", U],
  ["writing", "A tray of dry sand, salt or flour", "For drawing big letters with a finger.", "A baking tray and a thin layer of flour.", N],
  ["maths", "Thirty small things to count", "Children learn number by touching and moving things.", "Pasta shapes, buttons or pebbles. Stay close if anyone still puts things in their mouth.", M],
  ["maths", "Number cards from 0 to 10", "To match a written number to an amount.", "Cut up card and draw dots on the back.", M],
  ["maths", "Dice and a simple board game", "Counting on, taking turns and losing kindly, all at once.", "Draw a track on card and use buttons as the players.", U],
  ["maths", "Building bricks or blocks", "For shape, size, pattern and balance.", "Empty boxes and tins with no sharp edges.", U],
  ["maths", "Cups, jugs and spoons", "Full, empty, more and less make sense in water.", "Use kitchen ones in the bath or sink. Stay with them near water.", U],
  ["science", "A magnifying glass", "Makes looking slowly feel special.", "A phone camera zoomed in, or look with bare eyes and draw it.", N],
  ["science", "Seeds, a pot and soil", "Watching something grow teaches care and patience.", "Cress on damp kitchen paper, or a dried bean in a jar.", U],
  ["art", "Washable paint and big brushes", "For colour mixing and big arm movements.", "Three colours and white make most others. Sponges and leaves work as brushes.", M],
  ["art", "Child scissors and glue", "Snipping builds hand control.", "Tear paper instead, or make glue by cooking flour and water together.", M],
  ["dt", "A box of clean junk", "For models, dens and pretend play.", "Save boxes, tubes, lids and string.", U],
  ["music", "Things to shake, tap and bang", "For keeping a beat and copying a pattern.", "A saucepan and spoon, or rice in a sealed tub.", U],
  ["pe", "A ball and somewhere to climb", "Big movements come before neat small ones.", "Rolled-up socks indoors, and the park for climbing.", M],
  ["pe", "Waterproofs and wellies", "So that rain doesn't cancel outdoor play.", "Try second-hand shops and hand-me-down groups. Old clothes and a warm bath also work.", U],
  ["pshe", "Dressing-up and pretend play things", "Pretending is how they practise feelings and talk.", "Old scarves, hats, bags and an empty food packet shop.", N],
  ["geography", "Photos of places they know", "For talking about where things are and how to get there.", "Take them on your phone during a walk.", U],
  ["history", "Family photos, old and new", "Then and now begins with their own family.", "Ask a relative to share a few and tell the story.", U],
];

const KS1: Row[] = [
  ["phonics", "A set of sound cards", "For two minutes of quick practice each day.", "Write each spelling, such as sh or ai, on a square of card.", M],
  ["phonics", "Reading books that match the sounds they know", "They can work the words out, so confidence grows.", "Borrow them from the library. Ask staff for books in phonics order.", M],
  ["reading", "Story and fact books to share", "You read, they enjoy. This builds understanding and new words.", "The library. Aim for a mix of stories, poems and true books.", M],
  ["writing", "Sharp pencils, a rubber and a sharpener", "Neat writing is very hard with a blunt pencil.", "Any ordinary pencil will do. Buy a pack and keep them together.", M],
  ["writing", "Wide-lined paper or handwriting paper", "Lines show how tall each letter should be.", "Rule your own lines, about 1.5 cm apart.", M],
  ["writing", "A pencil grip", "Can help a child who holds the pencil very tightly.", "A small ball of dough pressed round the pencil, or an elastic band.", N],
  ["maths", "Fifty small things to count, and straws in tens", "To see tens and ones, adding and sharing.", "Dried pasta, and lolly sticks or straws tied in bundles of ten.", M],
  ["maths", "Number lines to 20 and a number square to 100", "To count on and back, and to spot patterns.", "Draw them on squared paper or the back of wallpaper.", M],
  ["maths", "A ruler, tape measure and kitchen scales", "For measuring real things.", "Paper tape measures are sometimes free in shops. Use the scales you cook with.", M],
  ["maths", "Real coins", "For playing shop and giving change.", "Use what is in your purse, and price up tins from the cupboard.", U],
  ["maths", "A clock with hands", "For learning o'clock and half past.", "Make one from a paper plate, a split pin and card hands.", U],
  ["maths", "Dice, dominoes and playing cards", "Quick number practice that doesn't feel like work.", "Charity shops. You can also write dots on a wooden cube.", U],
  ["science", "Things for growing: seeds, pots, soil", "To see what plants need.", "Beans in a jar with damp kitchen paper. Use yoghurt pots with holes in the bottom.", M],
  ["science", "A box of everyday materials", "To sort by what things are made of.", "Wood, plastic, metal, fabric, card and rubber from round the house.", U],
  ["science", "A magnifying glass", "For looking closely at leaves, minibeasts and fabric.", "The zoom on a phone camera.", U],
  ["history", "Family photos and one or two old objects", "Real things bring the past close.", "Ask a grandparent or neighbour. Many museums let you see objects online free.", U],
  ["geography", "A simple map and a globe or world map", "To find home, the UK and the oceans.", "Free online maps, a library atlas, or draw a map of your street.", M],
  ["art", "Paint, brushes, crayons and coloured paper", "For drawing, printing and mixing colours.", "Print with cut potatoes, sponges and leaves.", M],
  ["art", "Child scissors and glue", "For making, and for hand control.", "Supermarket own brand is fine.", M],
  ["dt", "Clean packaging, tape and string", "For building things that move or stand up.", "Keep a bag of boxes, tubes and lids.", U],
  ["dt", "Cooking tools they can use safely", "Cooking covers measuring, reading and science.", "A round-ended knife and soft foods. Cook something you would have made anyway.", U],
  ["music", "Something with notes, such as a small xylophone", "To hear high, low, loud and quiet.", "Glasses with different amounts of water, tapped gently.", N],
  ["pe", "A ball, a rope and chalk", "For throwing, catching, skipping and jumping games.", "Rolled socks, a washing line, and the park.", M],
  ["computing", "Some time on a computer or tablet", "For giving instructions, making simple pictures and staying safe.", "Libraries usually have free computers. Directions games need no screen at all.", U],
  ["re", "Stories from different beliefs", "To learn what matters to other people.", "The library, and conversations with neighbours and friends at festival times.", U],
];

const KS2: Row[] = [
  ["reading", "A steady supply of books at the right level", "They need many, many pages to become fluent.", "The library. A good test: they stumble on no more than five words on a page.", M],
  ["reading", "One longer book for you to read aloud", "They can enjoy harder stories than they can read alone.", "The library, or a free audiobook through the library's app.", M],
  ["writing", "Pens, pencils and an exercise book", "One book for drafts means nothing gets lost.", "Exercise books are cheap in supermarkets, most of all in late summer.", M],
  ["writing", "A children's dictionary and thesaurus", "To check spellings and find a stronger word.", "The library, charity shops, or a free online dictionary.", U],
  ["maths", "Squared paper", "Keeps columns straight in written sums.", "Print it free, or buy one squared exercise book.", M],
  ["maths", "A ruler, protractor and pair of compasses", "For shapes, angles and circles.", "A basic set in a tin costs little. String and a pencil will draw a circle.", M],
  ["maths", "A times table grid", "To look for patterns and to check answers.", "Make one together. Filling it in is a good lesson.", M],
  ["maths", "Fraction strips", "To see that two quarters are the same as a half.", "Cut strips of paper the same length and fold them.", U],
  ["maths", "Counters, dice and playing cards", "For tables games and quick recall.", "Dried beans for counters, and one pack of cards.", U],
  ["maths", "Kitchen scales, a jug and a tape measure", "For units and real problems.", "Use what is in the kitchen.", M],
  ["science", "A simple circuit kit: battery holder, wires, small bulb", "Electricity only makes sense when they can build it.", "Take a torch apart and put it back. Libraries and home education groups may lend kits. Never use mains electricity.", U],
  ["science", "Magnets", "For forces, and for sorting metals.", "Use fridge magnets. Keep small strong ones away from younger children, as they are dangerous if swallowed.", U],
  ["science", "A thermometer for air and water", "For fair tests on heating, cooling and weather.", "A cheap garden or kitchen thermometer.", N],
  ["science", "Jars, funnels, coffee filters and salt", "For dissolving, filtering and evaporating.", "All kitchen things. A cut-down plastic bottle makes a funnel.", U],
  ["history", "Long paper for a timeline", "To see what came first and how far apart things were.", "Tape sheets together, or use the back of a wallpaper roll.", M],
  ["history", "Library books on this year's topics", "Two sources are better than one.", "Ask the library to put a small pile aside for you.", M],
  ["geography", "An atlas or world map", "To find places as they come up in books and news.", "A second-hand atlas is fine for land and sea, but check country names and borders against a current map.", M],
  ["geography", "A local paper map and a compass", "For symbols, grid references and real walks.", "Libraries often have local maps to use. Phones usually have a compass.", U],
  ["languages", "A way to hear the language spoken well", "Good sounds come from good listening.", "Free lessons and songs online, or a friend who speaks it.", M],
  ["art", "Sketchbook, drawing pencils and paint", "To practise and come back to ideas.", "Staple paper together. A 2B pencil is a good all-rounder.", M],
  ["dt", "Card, tape, string, scissors and a junk box", "For models, levers and bridges.", "Packaging and split pins go a long way.", U],
  ["dt", "Ingredients for one dish a fortnight", "By the end of the year they can make a few meals.", "Let them cook what the family would eat anyway.", U],
  ["music", "An instrument to learn, or a voice", "A little practice most days works better than one long lesson.", "Singing is free. Some music services and groups lend instruments.", U],
  ["computing", "A computer with internet", "For coding, typing and finding things out.", "Library computers. Simple block coding tools are free.", M],
  ["pe", "Trainers, a ball and swimming things", "For fitness, skills and water safety.", "Free parks. Ask the pool about family or home education rates.", M],
  ["re", "Books and visits about different beliefs", "To meet ideas through real people and places.", "Many places of worship welcome visitors free if you ask first.", U],
];

const KS3: Row[] = [
  ["reading", "Whole books, chosen partly by them", "Reading for pleasure is what keeps skills growing at this age.", "The library, swaps with friends, and free e-books of older classics.", M],
  ["reading", "Newspapers or good articles", "For fact, opinion and how writers persuade.", "Library newspapers, or free news sites you both trust.", U],
  ["writing", "A folder with dividers for each subject", "They are learning to look after their own work.", "One ring binder with card dividers cut from cereal boxes.", M],
  ["writing", "A word processor", "Makes drafting and changing work much easier.", "Free office software, or a library computer.", U],
  ["maths", "A scientific calculator", "For powers, roots, angles and checking.", "Buy a basic one once and it will last to 16. Check it is allowed in exams.", M],
  ["maths", "Ruler, protractor, compasses and squared paper", "For geometry, graphs and scale drawing.", "A basic geometry tin, and squared paper you print yourself.", M],
  ["maths", "A book of practice questions with answers", "New skills need plenty of practice, and answers save you time.", "Second-hand copies are fine. Free question banks are easy to find.", M],
  ["science", "Safety goggles", "To protect eyes in any practical work with a splash or a snap.", "Cheap from a hardware shop. Don't swap them for sunglasses.", M],
  ["science", "Kitchen science things: jars, scales, thermometer, vinegar, bicarbonate of soda", "Plenty of real science can be done at a kitchen table.", "You probably have most of it. Follow a trusted set of instructions, and never mix cleaning products.", U],
  ["science", "A simple circuit kit with a few extra bulbs", "To compare series and parallel circuits.", "A free online circuit simulator does the same job.", U],
  ["science", "Videos of practicals you can't do at home", "Some experiments need a laboratory.", "Free online. Pause before the result and ask what will happen.", U],
  ["history", "Two different sources for each topic", "So they can compare who is telling the story and why.", "Library books, museum websites, and national and local archives online.", M],
  ["history", "Long paper or a wall for a timeline", "To hold the big picture together.", "The back of wallpaper, or string and pegs.", U],
  ["geography", "An up-to-date atlas or online maps", "For places, climate and population.", "Free online maps and satellite pictures.", M],
  ["geography", "A local paper map", "For scale, contour lines and grid references.", "Many libraries keep local walking maps to use or borrow.", U],
  ["languages", "A course to follow, with sound", "Progress needs a clear order and regular listening.", "Free apps and library courses. A weekly chat with a speaker helps most.", M],
  ["languages", "A two-way dictionary", "To look up words and check gender or spelling.", "A free online dictionary.", U],
  ["art", "Sketchbook, soft pencils, paint, black pen", "To practise and show how ideas change.", "One sketchbook a year is enough. Coffee makes a good brown wash.", M],
  ["dt", "Basic hand tools, and an adult beside them", "For measuring, cutting and joining.", "Borrow from a neighbour or a tool library.", N],
  ["dt", "Ingredients for a weekly dish", "Cooking is a skill they'll use for life.", "Put them in charge of one family meal a week.", U],
  ["music", "An instrument or free music software", "For playing, and for writing their own.", "Borrow or hire one. Free software runs in a web browser.", U],
  ["computing", "A computer they can use most days", "For coding, research and keeping work in order.", "A second-hand laptop, or booked time at the library.", M],
  ["pe", "Kit for one sport they like", "They are far more likely to keep going.", "Try second-hand kit first, until you know it will last.", M],
  ["re", "A good reference book on world beliefs", "To compare ideas fairly and accurately.", "The library, plus visits and talks.", U],
  ["pshe", "Trusted health and money websites", "For questions about bodies, feelings, safety and spending.", "The NHS and well-known young people's charities have free pages. Read them first.", M],
  ["general", "A paper planner or wall calendar", "Learning to run their own week matters as much as any subject.", "Print the week planner in this pack.", M],
];

const KS4: Row[] = [
  ["general", "The course outline for each exam subject", "It lists what can be tested. Exam boards call it the specification.", "Free on the exam board's website. Check the code and the year.", M],
  ["general", "Past papers with mark schemes", "To see how questions are asked and how marks are given.", "Free on exam boards' websites, except some of the newest ones.", M],
  ["general", "One study guide or textbook per subject", "To learn from and check against.", "Second-hand is fine if it matches the present course code. The library may have copies.", M],
  ["general", "Blank cards for quizzing", "Testing yourself works better than reading notes again.", "Cut up card, or use a free flashcard app.", M],
  ["general", "A folder for each subject", "Two years of notes need a home.", "Ring binders second-hand, with one divider per topic.", M],
  ["general", "A year planner showing exam dates", "To work back from the exam and leave time to revise.", "Print the year overview in this pack.", M],
  ["general", "A quiet place to work and a watch without internet", "To practise under exam conditions.", "A library study desk is free. Ask the exam centre what may be taken into the room.", U],
  ["reading", "A copy of each set text", "They need to read it more than once and write notes in it.", "Second-hand copies. Older classics are free as e-books. Check the exact texts with the exam board.", M],
  ["writing", "Black pens and lined paper", "Many exams are handwritten, and hands need practice.", "A multipack of simple black ballpoints.", M],
  ["writing", "A word processor", "For drafting, and for coursework if a subject has it.", "Free office software.", U],
  ["maths", "A scientific calculator", "Needed for most maths and science papers.", "One basic scientific model does it all. Check it against the exam rules.", M],
  ["maths", "Ruler, protractor, compasses and graph paper", "For constructions, graphs and scale drawing.", "A basic tin, and free printable graph paper.", M],
  ["maths", "A bank of questions by topic, with worked answers", "To fix one weak topic at a time.", "Free online. Many are sorted by grade.", M],
  ["science", "The list of required practicals", "Exams ask about them, even if your child only watched.", "It is in the course outline. Watch free videos and write up the method and results.", M],
  ["science", "Safety goggles and simple measuring things", "For the practical work that is safe at home.", "Kitchen scales, a jug, a stopwatch on a phone. Leave anything with heat, acids or chemicals to a proper laboratory.", U],
  ["science", "A copy of the equation sheet for physics", "So they know which equations are given and which must be learned.", "Free from the exam board. Check it is for the right year.", U],
  ["science", "A periodic table", "Used all the time in chemistry.", "Print the exam board's own version.", M],
  ["history", "Timelines and source collections, if chosen", "To learn dates and practise judging evidence.", "National archives and museums have free sets for students.", U],
  ["geography", "Maps, graphs and case studies, if chosen", "To give real places as examples.", "Free online maps and government statistics.", U],
  ["languages", "Regular speaking practice, if chosen", "Speaking is usually part of the exam.", "Swap half an hour a week with someone learning English.", U],
  ["art", "Sketchbooks and materials, if chosen", "Most of the marks come from a body of work over time.", "Ask the exam centre early whether they can take art, as many can't.", N],
  ["computing", "A computer they can use every day", "For research, coding, practice papers and applications.", "A second-hand laptop, or booked library time.", M],
  ["pe", "Something active they enjoy", "Movement helps sleep, mood and concentration.", "Walking, running and free home workouts cost nothing.", M],
  ["pshe", "Trusted health, money and careers websites", "For grown-up questions and next steps.", "The NHS, the National Careers Service and well-known charities have free pages.", M],
  ["re", "Books or films that raise big questions", "For thinking about beliefs, right and wrong.", "Library books, and a good argument over dinner.", N],
];

const ROWS: Record<KeyStage, Row[]> = { eyfs: EYFS, ks1: KS1, ks2: KS2, ks3: KS3, ks4: KS4 };

export function kitFor(ks: KeyStage): KitItem[] {
  return [...EVERYONE, ...ROWS[ks]].map(([subject, item, why, cheaper, need]) => ({ subject, item, why, cheaper, need }));
}
