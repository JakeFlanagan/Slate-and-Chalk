# Lesson files

You can write lessons in a file and load them into the app, from the Import tab under Plan. This page describes the file. It's for people who are happy editing JSON (a plain text format for data). A spreadsheet works too, and is simpler: see the end of the page.

There are five kinds of file:

- `"kind": "year"`: term dates, a weekly timetable and every unit for the year. Load it for a child and the whole year is planned.
- `"kind": "unit"`: one unit (a run of lessons for one subject), planned in from a start date.
- `"kind": "day"`: a day's timetable and its lessons, put on one child's calendar on one date.
- `"kind": "lessons"`: lessons for the library only.
- `"kind": "curriculum"`: a list of objectives to track. The files in [`packs/curricula`](../packs/curricula) are examples.

The file is checked when you load it. If something's wrong, nothing is saved and you get a list of what to fix. A day that already has work on it is never replaced. The biggest file you can load is 5 MB. There's a complete example in [`packs/examples/2026-10-02-home-day.json`](../packs/examples/2026-10-02-home-day.json).

```json
{
  "pack_version": 1,
  "kind": "day",
  "title": "Home day: Friday 2 October",
  "date": "2026-10-02",
  "schedule": [{ "at": "09:00", "label": "Phonics", "minutes": 25 }],
  "notes": ["The times are a guide."],
  "lessons": []
}
```

`lessons` needs at least one lesson, written as below. `date` is optional, and the date you choose when loading is used instead.

## A lesson

| Field | Required | |
|---|---|---|
| `subject` | yes | One of the subjects below |
| `title` | yes | |
| `activities` | yes | 1 to 30 activities, below |
| `aim`, `needs`, `warmUp` | | Shown on the teacher screen |
| `teacherNotes` | | List of paragraphs: how to run it |
| `startsAt` | | `"09:35"` |
| `minutes` | | 1 to 240 |
| `objectives` | | Curriculum objective codes |
| `also` | | Other subjects this lesson also teaches, e.g. `["reading", "art"]` for a story lesson ending in a drawing. It's planned under `subject` and counted under all of them |

The subjects are `phonics`, `reading`, `writing`, `maths`, `science`, `history`, `geography`, `re` (religious education), `art`, `dt` (design and technology), `music`, `computing`, `pe`, `pshe` (personal, social, health and economic education), `languages` and `other`.

## Activities

Every activity has an `id` (lower case letters, digits and dashes, different for each activity in the lesson), a `type` and a `title`. Optional on all of them:

| Field | |
|---|---|
| `prompt` | Instruction shown to the child |
| `teacher` | Note shown only on the teacher screen |
| `skill` | What progress is grouped under, e.g. `phonics.spelling`. Each type has a sensible default |
| `objectives` | Objective codes, overriding the lesson's |

"Child" means what happens on the child's screen; "Teacher" is the teacher screen.

| Type | Fields | Child | Teacher |
|---|---|---|---|
| `flash` | `items`: sounds | One big card at a time, back, next, mix up | Marks each card right or wrong, which moves both screens on |
| `words` | `items`: words, whole (`"night"`) or in sounds (`["n","igh","t"]`); `fred`: `false` for red words | Word tiles; tapping shows the sounds (logged as help) | Marks each word read aloud |
| `sentences` | `items`: sentences | Sentences to read | Marks each one |
| `timer` | `text` | Reads it, presses go and stop; every go is kept | Sees each time, can time it too |
| `spell` | `items`: words as sounds, `[["s","t","ay"], ["d","ay"]]` | One box per sound, then Check | Words to read out; every attempt |
| `paper` | `say` (for dictation), `starters`, `checklist` | Instructions and a checklist; the writing is on paper | Types what was written; misspellings, capital letter and full stop are picked out. Photo of the paper |
| `pad` | `items`: `{ "show": "🍎", "count": 9, "answer": 9 }` or `{ "prompt": "One more than 5 is", "answer": 6 }`; `max` (default 10) | Taps a number | Every answer |
| `numberline` | `lines`: `{ "from": 10, "to": 0, "blanks": [7, 4, 1] }`, up to 200 numbers long; `max` | Taps a gap, then a number | Every answer |
| `choose` | `items`: `{ "options": [3, 7], "answer": 7, "prompt": "Which is more?" }`. `prompt` is optional | Taps an option | Every answer |
| `sort` | `bins`: `{ "key", "label" }`; `items`: `{ "text", "bin" }` | Tap a card, tap a box, Check | Each card's result |
| `talk` | `fields`: labels | They say it, either screen types it | Same, typed text is shared live |
| `pick` | `options`: `{ "label", "icon" }` (`icon` is optional); `count`; `detail` | Picks cards, then says more about each | Same |
| `draw` | `canvases`: labels | Labels to draw on paper | Adds a photo of each drawing |
| `challenge` | `text` | "I did it!" | Can mark it too |
| `info` | `text`, `bullets` | Reference card | Same |

## How answers are scored

The app checks each tapped answer against the lesson. The first marked try at each question on a day is its first go, and progress is worked out from first goes. If you mark something by mistake you can undo it. The history keeps both.

## Units and years

A unit is a run of lessons for one subject, taught in order. Its lessons may leave out `subject`; they take the unit's.

```json
{
  "pack_version": 1,
  "kind": "unit",
  "subject": "history",
  "title": "Toys past and present",
  "term": "Spring 1",
  "lessons": [ { "title": "Toys I play with now", "activities": [] }]
}
```

`startsOn` (a date) or `term` (a half-term's name) says when it starts. Without either, it starts from the date you choose when loading. The empty lists here stand for lessons and activities written as above.

A year pack can carry everything at once. Each part is optional.

```json
{
  "pack_version": 1,
  "kind": "year",
  "title": "Year 1, 2026-27",
  "school_year": {
    "label": "2026-27",
    "startsOn": "2026-09-07",
    "endsOn": "2027-07-23",
    "terms": [
      { "name": "Autumn 1", "kind": "half_term", "startsOn": "2026-09-07", "endsOn": "2026-10-23" },
      { "name": "October half-term", "kind": "holiday", "startsOn": "2026-10-26", "endsOn": "2026-10-30" }
    ]
  },
  "timetable": {
    "slots": [
      { "days": [1, 2, 3, 4, 5], "startsAt": "09:00", "minutes": 25, "subject": "phonics" },
      { "days": [1, 2, 3, 4, 5], "startsAt": "10:05", "minutes": 25, "kind": "break", "label": "Snack" }
    ]
  },
  "units": [ { "subject": "history", "title": "Toys past and present", "term": "Spring 1", "lessons": [] }]
}
```

Days are numbered 1 (Monday) to 7 (Sunday). A slot's `kind` is `lesson` (needs a `subject`), `break` or `routine` (need a `label`). Loading a timetable replaces the child's current one.

### How lessons are planned

Each unit's lessons go into that subject's timetable slots, in order, from the unit's start date. Holidays, days outside every term, and days off are skipped. Units of the same subject run one after another. Lessons put on a day by hand (from a day pack) keep their slot, and units plan around them.

Anything that has happened stays put: a lesson with work logged, marked taught, or skipped. A planned lesson whose day passes without it happening can be pushed along from Today or the calendar. It moves to the next free slot and everything after it follows. Taking a day off does the same straight away.

## Spreadsheets

One row per lesson, in teaching order, with a header row. Rows with the same `unit` and `subject` become one unit.

| Column | Required | |
|---|---|---|
| `unit` | | Unit name; rows without one are grouped by subject |
| `subject` | yes | As above. `english` and `literacy` become writing, `numeracy` becomes maths, and `french`, `spanish`, `german` and `welsh` become languages |
| `title` | yes | |
| `aim`, `needs`, `warm_up`, `minutes` | | |
| `instructions` | | What to do. This becomes the lesson's one activity |
| `starts_on` | | A date, for the unit |
| `also` | | Other subjects the lesson also covers, separated by `;`, like `reading; art` |

A template is at [`public/templates/lessons-template.csv`](../public/templates/lessons-template.csv). You can download it from the Import tab.

## The planning workbook

The planning pack (under Plan) has an Excel workbook, `2 Planning workbook.xlsx`. The Import tab reads it too. These sheets are read, and the rest are there to help you plan:

| Sheet | What the app takes from it |
|---|---|
| Lessons | One lesson a row. Rows without a title are skipped |
| Timetable | The week, only if you tick the box to use it |
| Year plan | Topics, used as the unit name for lessons that don't have one |

The workbook also carries the term dates it was made with, and the app uses them if it has none for that year. Changing the Calendar sheet doesn't change them. Keep the sheet names and the headings. Rows with the same unit name become one unit. Dates can be left empty, and lessons then go into the next free spaces in order. Loading the same workbook again adds only what's new.
