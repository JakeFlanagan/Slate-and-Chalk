# How the ready-made plans are written

There's a folder for each year, Reception to Year 6. Every year has three levels, built from the same files:

- **Essentials**: the bare minimum. Phonics, reading, writing and maths.
- **Recommended**: a good balance. Essentials plus science, history, geography, art, design and technology, music, PE, computing, PSHE and RE.
- **Advanced**: everything and then some. Recommended plus the `stretch` step in each lesson, the units marked "advanced", a language and projects.

Each file holds one or more subjects. The app reads these files itself, so a change here shows up the next time it starts. A year is 36 teaching weeks.

```
# Maths

## Week 1: Counting to 10
One or two sentences for the parent: what this unit is for and what it leads to.

### How many are there?
minutes: 30
goals: MA-Y1-02
aim: Count up to 10 things without missing any.
needs: 10 small things to count, such as buttons.
warm: Clap and count to 10 together.
note: Say and show: "I touch each one once as I count."
note: Watch for: counting faster than they point. Slow down and move each one as you say its number.
note: Easier: count 5. Harder: count things that can't be moved, such as pictures.
@Number answers: How many?
> Count, then tap the number.
🍎 x 6
🐟 x 9
@Talk: Tell me
How do you know there are 9?
```

`minutes`, `aim`, `needs`, `warm`, `note`, `goals` and `also` go under the lesson's title, one to a line. `note` can be used more than once. `stretch` is one harder step, shown only in Advanced. A unit for Advanced alone starts `## Week 5, advanced: Title`. An activity starts with `@`, its type and its title. A line starting with `>` right under it is what the child is asked to do. The lines after that are its content.

| Type | Content |
|---|---|
| Flash cards | One card on each line |
| Read words | One word on each line, with / between the sounds: `n/igh/t` |
| Read sentences | One sentence on each line |
| Timed reading | The text |
| Spelling | One word on each line, with / between the sounds |
| Writing on paper | Lines starting `Say:` (to read out), `Starter:` or `Check:` |
| Number answers | `3 + 4 = 7`, or `🍎 x 9` to count. Whole answers from 0 to 100 |
| Number line | `0 to 10: 3, 7` (the numbers after the colon are missing) |
| Choose one | `Which is a mammal? \| frog \| dog* \| duck` with * after the right answer |
| Sort into groups | `Living: tree, cat` with two to four groups, one on each line |
| Talk | One question on each line, up to eight |
| Pick and describe | `Dragon \| 🐉`, two to twelve lines, then `Pick: 2` and `Say: It is` |
| Drawing | One title on each line, up to four |
| Challenge | Something to go and do |
| Instructions | Text, with lines starting `-` as bullet points |
