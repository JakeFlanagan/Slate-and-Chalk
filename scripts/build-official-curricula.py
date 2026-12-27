#!/usr/bin/env python3
"""Builds the curricula in packs/curricula (except England KS1) from the official pages.

Every source is under the Open Government Licence v3.0. Save these into one folder, then run
    python3 -I scripts/build-official-curricula.py <folder> packs/curricula

  e-*.html      National Curriculum programmes of study, gov.uk
  eyfs.txt      EYFS statutory framework for group and school-based providers, gov.uk
                (the PDF, converted with: pdftotext eyfs.pdf)
  eo.html       Curriculum for Excellence experiences and outcomes, education.gov.scot
                (the Word file, converted with: soffice --headless --convert-to html eo.doc)
  ni-order.html Education (Curriculum Minimum Content) Order (NI) 2007, legislation.gov.uk
  wm.txt        Statements of what matters code, gov.wales (pdftotext -layout)

The Welsh descriptions of learning on Hwb are left out on purpose: Hwb's terms don't allow
commercial use.
"""
import json, os, re, sys
from bs4 import BeautifulSoup

SRC, OUT = sys.argv[1], sys.argv[2]
VERSION = "2026-12"


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8", errors="replace") as f:
        return f.read()


def clean(s):
    s = re.sub(r"\s+", " ", s.replace("\u00ad", "")).strip()
    s = re.sub(r"\[Fraction: ?([^\]]+)\]", r"\1", s)
    s = re.sub(r"\[(English appendix \d)\]/\S+\)", r"\1", s)
    s = re.sub(r",? *\[", " (", s).replace("]", ")").replace("h`elp", "help")
    s = re.sub(r"^\{([^{}]*)\}?$", r"\1", s)
    s = re.sub(r"\s+([,.;:)])", r"\1", s)
    return re.sub(r"[;.,]$", "", re.sub(r";? and$", "", s)).strip()


def cap(s):
    return s[:1].upper() + s[1:]


# Headings and slips on the official pages that don't read as goals on their own: code, (strand, text).
WORDING = {
    "EN-KS2-01": ("Reading", "Build skill in word reading"),
    "EN-KS2-02": ("Reading", "Build skill in comprehension (both listening and reading)"),
    "EN-KS2-03": ("Writing", "Build skill in transcription (spelling and handwriting)"),
    "EN-KS2-04": ("Writing", "Build skill in composition (articulating ideas and structuring them in speech and writing)"),
    "MA-KS4-01": ("Subject content", "Learn the mathematical content for all pupils (shown without curly braces)"),
    "MA-KS4-02": ("Subject content", "Learn the additional mathematical content for more highly attaining pupils (shown in curly braces { })"),
    "NI-FS-PDM-01": ("Athletics", "Learn, understand and develop the core skills of running, jumping and throwing in a co-operative context, through activities and physical challenges"),
    "NI-FS-PDM-02": ("Dance", "Respond to a variety of stimuli and use body movements to communicate ideas and express feelings"),
    "NI-FS-PDM-03": ("Games", "Develop games skills through a range of activities and using a variety of equipment"),
    "NI-FS-PDM-04": ("Gymnastics", "Explore, create, practise and improve body management skills"),
    "NI-FS-PDM-05": ("Physical development and movement", None),
    "NI-FS-PDM-06": ("Physical development and movement", None),
    "NI-FS-PDM-07": ("Physical development and movement", None),
    "NI-FS-PDM-08": ("Physical development and movement", None),
    "NI-FS-PDM-09": ("Physical development and movement", None),
}


class Pack:
    def __init__(self, slug, name, region, licence, source):
        self.meta = dict(pack_version=1, kind="curriculum", slug=slug, name=name, region=region, version=VERSION, licence=licence, source=source)
        self.rows, self.n, self.seen = [], {}, set()

    def add(self, prefix, subject, stage, strand, text, statutory=True, code=None):
        text = cap(clean(text))
        text += "}" * (text.count("{") - text.count("}"))
        if len(text) < 4 or (stage, subject, strand, text) in self.seen:
            return
        self.seen.add((stage, subject, strand, text))
        if len(text) > 500:
            text = text[:497].rsplit(" ", 1)[0] + "..."
        if code is None:
            self.n[prefix] = self.n.get(prefix, 0) + 1
            code = f"{prefix}-{self.n[prefix]:02d}"
        strand, text = WORDING.get(code, (strand, None))[0], WORDING.get(code, (None, None))[1] or text
        self.rows.append(dict(code=code, subject=subject, stage=stage, strand=clean(strand)[:120], text=text, statutory=statutory))

    def save(self):
        with open(os.path.join(OUT, self.meta["slug"] + ".json"), "w", encoding="utf-8") as f:
            json.dump({**self.meta, "objectives": self.rows}, f, ensure_ascii=False, indent=1)
            f.write("\n")
        by = {}
        for r in self.rows:
            by[r["stage"]] = by.get(r["stage"], 0) + 1
        print(self.meta["slug"], len(self.rows), by)


# England

ENG_LIC = "Contains public sector information licensed under the Open Government Licence v3.0 (National Curriculum in England, Department for Education)."
ENG_SRC = "https://www.gov.uk/government/collections/national-curriculum"
england = {k: Pack(f"england-{k}", f"England National Curriculum, Key Stage {k[2]}", "england", ENG_LIC, ENG_SRC) for k in ("ks2", "ks3", "ks4")}


def item_texts(li):
    """A bullet with its sub-bullets folded in ("stem: one; two"), or one each if that's too long."""
    def words(x):
        return clean("".join(c.get_text(" ") if hasattr(c, "get_text") else str(c) for c in x.children if getattr(c, "name", None) not in ("ul", "ol"))).rstrip(":")

    subs = [words(x) for x in li.find_all("li")]
    own = words(li)
    if not subs:
        return [own]
    subs[0] = re.sub(r" The range will include$", "", subs[0])
    whole = f"{own}: {'; '.join(subs)}"
    return [whole] if len(whole) <= 400 else [f"{own}: {s}" for s in subs]


def england_page(file, code, subject_of):
    body = BeautifulSoup(read(file), "lxml").select_one(".govspeak")
    for box in body.select(".call-to-action"):  # non-statutory examples
        box.decompose()
    for sup in body.find_all("sup"):
        sup.replace_with("^" + sup.get_text())
    ks = year = None
    strand, h3, skip = "", "", False
    for el in body.find_all(["h2", "h3", "h4", "h5", "li"]):
        if el.name == "li":
            if skip or ks not in england or el.find_parent("li"):
                continue
            subject = subject_of(strand, ks)
            if subject:
                stage = year or f"KS{ks[2]}"
                tag = "" if stage.startswith("KS") else "-" + re.sub(r"[^0-9]+", "", stage.replace("Years ", "Y").replace("Year ", "Y")).join(["Y", ""])
                for t in item_texts(el):
                    england[ks].add(f"{code}-{ks.upper()}{tag}", subject, stage, strand or "Subject content", t)
            continue
        t = clean(el.get_text(" "))
        if re.search(r"non-statutory|^Glossary|^Purpose of study|^Aims$|^Introduction", t, re.I):
            skip = True
            continue
        m = re.match(r"Key stage ([1-4])", t, re.I)
        if m:
            ks, year, strand = f"ks{m[1]}", None, ""
        elif re.match(r"Lower key stage 2|Upper key stage 2", t, re.I):
            ks, strand = "ks2", ""
            year = "Years 3 and 4" if t.lower().startswith("lower") else "Years 5 and 6"
        elif re.match(r"Years? (\d)( and (\d))? programme", t):
            m = re.match(r"Years? (\d)( and (\d))? programme", t)
            year = f"Years {m[1]} and {m[3]}" if m[3] else f"Year {m[1]}"
            ks = "ks1" if int(m[1]) < 3 else "ks2"
            strand = ""
        elif t.startswith("Spoken language") and ks is None:
            ks, year, strand = "ks2", None, "Spoken language"
        elif re.match(r"Swimming and water safety", t):
            ks, strand = "ks2", t
        elif not re.match(r"Subject content$", t):
            if el.name == "h3":
                h3 = t
                strand = t
            else:
                strand = f"{h3}: {t}" if h3 and el.name in ("h4", "h5") and file in ("e-sc.html",) else t
        skip = False


def english(strand, ks):
    s = strand.lower()
    if s.startswith("reading") or s.startswith("spoken"):
        return "reading"
    return "writing"


england_page("e-eng.html", "EN", english)
england_page("e-ma.html", "MA", lambda *_: "maths")
england_page("e-sc.html", "SC", lambda *_: "science")
for f, code, subj in [("history", "HI", "history"), ("geography", "GE", "geography"), ("computing", "CO", "computing"), ("music", "MU", "music"), ("physical-education", "PE", "pe"), ("art", "AD", "art"), ("dt", "DT", "dt"), ("lang", "LA", "languages"), ("citizenship", "CI", "pshe")]:
    england_page(f"e-{f}.html", code, lambda *_, s=subj: s)
for p in england.values():
    p.save()

# England, early years

eyfs = Pack("england-eyfs", "England Early Years Foundation Stage (Reception)", "england",
            "Contains public sector information licensed under the Open Government Licence v3.0 (Early years foundation stage statutory framework, Department for Education). Educational programmes are shortened; the wording of the early learning goals is the framework's own.",
            "https://www.gov.uk/government/publications/early-years-foundation-stage-framework--2")
PROGRAMMES = [
    ("CL", "Communication and language", "reading", ["Reading frequently to children, and engaging", "Through conversation, storytelling and role play"]),
    ("PSED", "Personal, social and emotional development", "pshe", ["Children should be supported to manage emotions", "Through adult modelling and guidance", "Through supported interaction"]),
    ("PD", "Physical development", "pe", ["By creating games", "Repeated and varied opportunities to explore"]),
    ("LIT", "Literacy", "reading", ["It only develops when adults talk"]),
    ("LIT", "Literacy", "phonics", ["Skilled word reading"]),
    ("LIT", "Literacy", "writing", ["Writing involves transcription"]),
    ("MA", "Mathematics", "maths", ["Children should be able to count", "In addition, it is important that the curriculum", "It is important that children develop positive attitudes and interests in mathematics"]),
    ("UW", "Understanding the world", "geography", ["The frequency and range of children's personal experiences", "In addition, listening to a broad selection"]),
    ("EAD", "Expressive arts and design", "art", ["It is important that children have regular opportunities to engage with the arts"]),
]
GOALS = [
    ("LAU", "Listening, Attention and Understanding", "reading"), ("SP", "Speaking", "reading"), ("SR", "Self-Regulation", "pshe"), ("MS", "Managing Self", "pshe"),
    ("BR", "Building Relationships", "pshe"), ("GM", "Gross Motor Skills", "pe"), ("FM", "Fine Motor Skills", "pe"), ("CO", "Comprehension", "reading"),
    ("WR", "Word Reading", "phonics"), ("WT", "Writing", "writing"), ("NU", "Number", "maths"), ("NP", "Numerical Patterns", "maths"), ("PP", "Past and Present", "history"),
    ("PC", "People, Culture and Communities", "geography"), ("NW", "The Natural World", "science"), ("CM", "Creating with Materials", "art"), ("IE", "Being Imaginative and Expressive", "music"),
]
text = read("eyfs.txt").replace("\u2019", "'").replace("\u2018", "'").replace("\u2013", "-")
text = text[text.index("Educational Programmes\n"):text.rindex("Learning and Development Considerations")]
text = re.sub(r"11 Guidance on physical activity.*?report\.\n", "", text, flags=re.S)
text = re.sub(r"\n\s*\d{1,2}\n", "\n", text.replace("\f", "\n")).replace("lives 11.", "lives.")
programmes, goals = text.split("Early Learning Goals\n", 1)
sentences = re.split(r"(?<=\.) ", re.sub(r"\s+", " ", programmes))
for short, area, subject, starts in PROGRAMMES:
    for start in starts:
        found = [s for s in sentences if s.startswith(start)]
        assert len(found) == 1, (start, len(found))
        eyfs.add(f"EY-{short}", subject, "Reception", f"{area}: educational programme", re.sub(r"^It only develops", "Language comprehension only develops", re.sub(r"^In addition, ", "", found[0])))
for (short, goal, subject), body in zip(GOALS, re.split(r"ELG: ", goals)[1:], strict=True):
    title, body = body.split("\n", 1)
    assert title.strip() == goal, title
    for bullet in body.split("\u2022")[1:]:
        eyfs.add(f"EY-ELG-{short}", subject, "Reception", f"Early learning goal: {goal}", re.split(r"\.\s*\n", bullet + "\n")[0])
eyfs.save()

# Scotland

scot = Pack("scotland-cfe", "Curriculum for Excellence", "scotland",
            "Contains public sector information licensed under the Open Government Licence v3.0 (Curriculum for Excellence: experiences and outcomes, Education Scotland).",
            "https://education.gov.scot/curriculum-for-excellence/curriculum-for-excellence-documents/experiences-and-outcomes/")
SCOT = {"MNU": "maths", "MTH": "maths", "SCN": "science", "TCH": "dt", "SOC": "history", "RME": "re", "HWB": "pshe", "MLAN": "languages", "EXA": "art", "LIT": "writing", "ENG": "writing"}
SCOT_STRAND = {"MNU": "Numeracy", "MTH": "Mathematics", "SCN": "Sciences", "TCH": "Technologies", "SOC": "Social studies", "RME": "Religious and moral education", "HWB": "Health and wellbeing", "MLAN": "Modern languages", "EXA": "Expressive arts", "LIT": "Literacy", "ENG": "English"}
LEVELS = ["Early", "First", "Second", "Third", "Fourth"]
CODE = re.compile(r"\b(MNU|MTH|SCN|TCH|SOC|RME|HWB|MLAN|EXA|LIT|ENG) ?([0-4])-(\d+[a-z])\b")


def scot_subject(area, level, num):
    n = int(re.match(r"\d+", num)[0])
    if area == "EXA":
        return "music" if 16 <= n <= 19 else "pe" if 8 <= n <= 11 else "art"
    if area == "HWB":
        return "pe" if 21 <= n <= 28 else "pshe"
    if area == "SOC":
        return "history" if n <= 6 else "geography" if n <= 14 else "pshe"
    if area == "TCH":
        return "computing" if n in (1, 2, 3, 13, 14, 15) else "dt"
    if area in ("LIT", "ENG"):
        return "writing" if 20 <= n <= 31 else "reading"
    return SCOT[area]


done = {}
for cell in BeautifulSoup(read("eo.html"), "lxml").find_all("td"):
    if cell.find("table"):
        continue
    t = re.sub(r"\s+", " ", cell.get_text(" ")).strip()
    start = 0
    ms = list(CODE.finditer(t))
    i = 0
    while i < len(ms):
        j = i
        while j + 1 < len(ms) and re.fullmatch(r"[\s/,&]*(and)?\s*", t[ms[j].end():ms[j + 1].start()]):
            j += 1
        text = clean(re.sub(r"^[\s/,*]+", "", t[start:ms[i].start()]))
        for m in ms[i:j + 1]:
            code = f"{m[1]} {m[2]}-{m[3]}".replace(" ", "-")
            if len(text) > 20 and code not in done:
                done[code] = (m[1], int(m[2]), m[3], text)
        start = ms[j].end()
        i = j + 1
for code, (area, level, num, text) in sorted(done.items(), key=lambda kv: (kv[1][1], list(SCOT).index(kv[1][0]), int(re.match(r"\d+", kv[1][2])[0]), kv[1][2])):
    scot.add("", scot_subject(area, level, num), LEVELS[level], SCOT_STRAND[area], text, code=code)
scot.save()

# Northern Ireland

ni = Pack("northern-ireland", "Northern Ireland Curriculum", "northern_ireland",
          "Contains public sector information licensed under the Open Government Licence v3.0 (Education (Curriculum Minimum Content) Order (Northern Ireland) 2007). Key Stage 3 shows the knowledge, understanding and skills for each subject.",
          "https://www.legislation.gov.uk/nisr/2007/46/made")
raw = read("ni-order.html")
raw = raw[raw.find("SCHEDULE 1"):]
soup = BeautifulSoup(raw, "lxml")
for x in soup.find_all(["sup"]):
    x.unwrap()
soup.smooth()
lines = [re.sub(r"\s+", " ", l).strip() for l in soup.get_text("\n").split("\n")]
lines = [l.lstrip(": ") for l in lines if l and not re.fullmatch(r"\W+", l)]
NI_AREA = {"LANGUAGE AND LITERACY": "reading", "MATHEMATICS AND NUMERACY": "maths", "THE ARTS": "art", "THE WORLD AROUND US": "science", "PERSONAL DEVELOPMENT AND MUTUAL UNDERSTANDING": "pshe", "PHYSICAL DEVELOPMENT AND MOVEMENT": "pe", "PHYSICAL EDUCATION": "pe"}
NI_SUB = {"TALKING AND LISTENING": "reading", "READING": "reading", "WRITING": "writing", "ART AND DESIGN": "art", "MUSIC": "music", "DRAMA": "art"}
KS3 = [("English", "writing", "EN"), ("Irish", None, ""), ("Financial Capability", "maths", "FC"), ("Mathematics", "maths", "MA"), ("Art and Design", "art", "AD"), ("Music", "music", "MU"), ("Drama", "art", "DR"), ("History", "history", "HI"), ("Geography", "geography", "GE"), ("Science", "science", "SC"), ("Technology", "dt", "TD"), ("Employability", "pshe", "EM"), ("Citizenship", "pshe", "CI"), ("Personal Development", "pshe", "PD"), ("Home Economics", "dt", "HE"), ("Modern Languages", "languages", "LA"), ("Physical Education", "pe", "PE")]
stage = area = strand = subject = stem = None
ks3 = None
for l in lines[lines.index("PART 2"):]:
    if re.fullmatch(r"PART \d", l):
        stage = {"PART 2": "Foundation Stage", "PART 3": "Key Stage 1", "PART 4": "Key Stage 2", "PART 5": "Key Stage 3"}.get(l)
        stem = area = subject = None
        continue
    if stage is None or l.startswith("EXPLANATORY NOTE"):
        stage = None
        continue
    if stage == "Key Stage 3":
        head = re.fullmatch(r"(MODERN LANGUAGES|[A-Z][A-Z ]+: .+)", l)
        if head:
            title = re.sub(r" (in|for) .*schools?.*$", "", l.split(": ")[-1])
            title = title.capitalize() if title.isupper() else title
            ks3 = next((k for k in KS3 if k[0].lower() in l.split(": ")[-1].lower()), None)
            stem, taking = None, False
            continue
        if re.match(r"(Pupils|Young people) should have opportunities", l):
            stem, taking = None, True
        elif l.startswith(("Opportunities must also", "Learning Outcomes")):
            taking = False
        elif l.endswith(":"):
            stem = re.sub(r"^and by developing", "develop", l[:-1])
            stem = re.sub(r"^through a", "learn about a", stem)
        elif ks3 and ks3[1] and taking and (re.search(r"[;.,]$", l) or stem == "learn about") and len(l) > 8:
            joined = stem and (l[0].islower() or stem == "learn about") and not re.match(r"(develop|research|communicate|demonstrate) ", l)
            ni.add(f"NI-KS3-{ks3[2]}", ks3[1], stage, title, f"{stem} {l}" if joined else l)
            if l.endswith("."):
                stem = None
        continue
    if l.upper() in NI_AREA:
        area, subject, strand, stem = l.title(), NI_AREA[l.upper()], l.capitalize(), None
        continue
    if l.isupper() and len(l) > 4:
        strand, stem = l.capitalize(), None
        subject = NI_SUB.get(l, subject)
        continue
    if area is None or re.match(r"(The minimum content|Teachers should|Through the contributory|Pupils should be enabled|As pupils progress|Through modelled|Children should|Through)", l) and not l.endswith(";"):
        stem = None
        continue
    if l == "Progression":
        stem = None
        continue
    if l.endswith(":"):
        stem = l[:-1]
        continue
    if l in ("Art and Design", "Music", "Drama"):
        subject, strand, stem = NI_SUB[l.upper()], l, None
        continue
    if not re.search(r"[;.]$", l) and len(l) < 70:
        strand, stem = l, None
        continue
    pre = {"Foundation Stage": "FS", "Key Stage 1": "KS1", "Key Stage 2": "KS2"}[stage]
    ni.add(f"NI-{pre}-{''.join(w[0] for w in area.split() if w[0].isupper() and w not in ('And', 'The'))}", subject, stage, strand, f"{stem} {l}" if stem else l)
    if l.endswith("."):
        stem = None
ni.save()

# Wales

wales = Pack("wales-cfw", "Curriculum for Wales", "wales",
             "Contains public sector information licensed under the Open Government Licence v3.0 (Curriculum for Wales: statements of what matters code, Welsh Government). Each statement is repeated for the five progression steps so progress can be marked at each one.",
             "https://www.gov.wales/curriculum-wales-statements-what-matters-code")
AREAS = {"1": ("Expressive arts", "EA", "art"), "2": ("Health and well-being", "HW", "pshe"), "3": ("Humanities", "HU", "history"), "4": ("Languages, literacy and communication", "LL", "writing"), "5": ("Mathematics and numeracy", "MN", "maths"), "6": ("Science and technology", "ST", "science")}
SPECIAL = {"2.1": "pe", "3.3": "geography", "3.4": "history", "3.1": "history", "3.2": "re", "3.5": "pshe", "4.1": "languages", "4.2": "reading", "4.3": "writing", "4.4": "reading", "6.2": "dt", "6.6": "computing"}
txt = read("wm.txt")
txt = txt[txt.index("2.1 Expressive arts"):]
stmts = re.findall(r"^\s*2\.([1-6])\.(\d)\s+(.+?)(?=\n\s*\n)", txt, re.S | re.M)
for step in range(1, 6):
    for a, n, t in stmts:
        name, short, subj = AREAS[a]
        wales.add("", SPECIAL.get(f"{a}.{n}", subj), f"Progression step {step}", name, t, code=f"CFW-{short}{n}-PS{step}")
wales.save()
