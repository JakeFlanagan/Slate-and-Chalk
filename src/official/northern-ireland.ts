import { source, type Nation } from "./nation";

const DE = "Department of Education";
const LEG = "legislation.gov.uk";
const ND = "nidirect";

export const northernIreland: Nation = {
  legal: [
    {
      title: "Your child must get a suitable full-time education",
      text: "Article 45 of the Education and Libraries (Northern Ireland) Order 1986 puts this duty on you, the parent. Once your child is of compulsory school age, you must make sure they get an efficient, full-time education that suits their age, ability and aptitude, and any special educational needs. It can be at school \"or otherwise\". Home education is the \"or otherwise\".",
      must: true,
      source: "ni-art-45",
    },
    {
      title: "When the duty starts and ends",
      text: "It starts earlier than in the rest of the UK. A child who turns four on or before 1 July is of compulsory school age from 1 August that year. A child who turns four from 2 July onwards starts the following year. Parents of children born from 1 April to 1 July can choose to wait a year. It ends on 30 June of the school year your child turns 16. A child who turns 16 from 2 July to 31 August, or whose start was put off a year, finishes a year later.",
      must: false,
      source: "ni-art-46",
    },
    {
      title: "Leaving a mainstream school",
      text: "You don't need permission from the school or the Education Authority (EA). You do need to tell the principal, so that your child comes off the register. Do it in writing and keep a copy.",
      must: false,
      source: "ni-home",
    },
    {
      title: "Leaving a special school",
      text: "Official advice is that you need to let the Education Authority know if you are taking your child out of a special school. If your child has a statement, contact the EA before they leave and agree how their needs will be met.",
      must: false,
      source: "ni-home",
    },
    {
      title: "Registering",
      text: "Official advice doesn't ask you to register as a home educator, and says you don't need special permission. The new registers of children not in school in England and Wales don't cover Northern Ireland.",
      must: false,
      source: "ni-home",
    },
    {
      title: "If the Education Authority asks about your child's education",
      text: "It can make informal enquiries to check that your child is getting a suitable education. You choose how to answer: a written report, samples of work, a visit, or a meeting somewhere else, with or without your child there.",
      must: false,
      source: "ni-home",
    },
    {
      title: "If you get a formal notice",
      text: "If it appears that your child isn't getting a suitable education, the Education Authority must send you a written notice. You get at least 14 days to show that they are. Always answer it, in writing, before the deadline.",
      must: false,
      source: "ni-sch-13",
    },
    {
      title: "If you get a school attendance order",
      text: "If the Education Authority still isn't satisfied, and thinks your child should be in school, it must order you to register them at a named school. Not following the order is an offence, unless you prove your child is getting a suitable education elsewhere. You can ask for the order to be cancelled once you have suitable arrangements in place.",
      must: true,
      source: "ni-sch-13",
    },
    {
      title: "No set curriculum, timetable or terms",
      text: "Your child doesn't have to follow the Northern Ireland Curriculum or take tests. You don't have to keep school hours, days or terms, have a fixed timetable, give formal lessons or be a qualified teacher.",
      must: false,
      source: "ni-home",
    },
    {
      title: "Special needs and statements",
      text: "You can home educate a child with special educational needs. If they have a statement (a legal document setting out their needs and support), the Education Authority must review it at least once a year.",
      must: false,
      source: "ni-statement",
    },
    {
      title: "Exams, and who pays",
      text: "Your child doesn't have to take any tests or exams. There is no direct funding for home education, so expect to find an exam centre yourself and pay the fees.",
      must: false,
      source: "ni-home",
    },
  ],
  stage: [
    {
      title: "Foundation Stage",
      text: "This is what schools call P1 and P2. The areas are language and literacy, mathematics and numeracy, the arts, the world around us, personal development and mutual understanding, and physical education. Schools also teach religious education. None of it binds you at home.",
      must: false,
      source: "ni-curriculum",
      ks: ["eyfs", "ks1"],
      years: [0, 1],
    },
    {
      title: "Key Stage 1",
      text: "This is P3 and P4. The areas are language and literacy, mathematics and numeracy, the arts, the world around us, personal development and mutual understanding, and physical education. Schools also teach religious education. None of it binds you at home.",
      must: false,
      source: "ni-curriculum",
      ks: ["ks1", "ks2"],
      years: [2, 3],
    },
    {
      title: "Key Stage 2",
      text: "This is P5 to P7. The areas are language and literacy, mathematics and numeracy, the arts, the world around us, personal development and mutual understanding, and physical education. Schools also teach religious education. None of it binds you at home.",
      must: false,
      source: "ni-curriculum",
      ks: ["ks2"],
      years: [4, 5, 6],
    },
    {
      title: "Key Stage 3",
      text: "This is Years 8 to 10. The areas are language and literacy, mathematics and numeracy, modern languages, the arts, environment and society, physical education, and science and technology. Schools also teach religious education, and Learning for Life and Work. None of it binds you at home.",
      must: false,
      source: "ni-curriculum",
      ks: ["ks3"],
    },
    {
      title: "Key Stage 4",
      text: "This is Years 11 and 12. Schools must teach Learning for Life and Work, physical education, religious education and a set of skills. The rest is chosen. None of it binds you at home.",
      must: false,
      source: "ni-curriculum",
      ks: ["ks4"],
    },
    {
      title: "GCSEs",
      text: "Most young people in school work towards GCSEs in Years 11 and 12. Your child doesn't have to take any. If they want to, find an exam centre that takes private candidates early on, ideally the autumn before the exams.",
      must: false,
      source: "ni-gcse",
      ks: ["ks4"],
    },
    {
      title: "National checks",
      text: "At the moment only a sample of school pupils in Years 4, 7 and 10 take literacy and numeracy assessments. A new curriculum starts in schools from 2028 to 2029, with new tests in Year 4 from March 2030 and in Years 7 and 10 from March 2031. Home-educated children don't have to take tests.",
      must: false,
      source: "ni-assess",
      ks: ["eyfs", "ks1", "ks2", "ks3"],
    },
  ],
  sources: [
    source("ni-art-45", LEG, "Education and Libraries (Northern Ireland) Order 1986, article 45", "https://www.legislation.gov.uk/nisi/1986/594/article/45"),
    source("ni-art-46", LEG, "Education and Libraries (Northern Ireland) Order 1986, article 46 (school age)", "https://www.legislation.gov.uk/nisi/1986/594/article/46"),
    source("ni-sch-13", LEG, "Education and Libraries (Northern Ireland) Order 1986, schedule 13 (notices and orders)", "https://www.legislation.gov.uk/nisi/1986/594/schedule/13"),
    source("ni-home", ND, "Educating your child at home", "https://www.nidirect.gov.uk/articles/educating-your-child-home"),
    source("ni-statement", ND, "Special educational needs: statements", "https://www.nidirect.gov.uk/articles/special-educational-needs-statements"),
    source("ni-curriculum", DE, "Statutory curriculum", "https://www.education-ni.gov.uk/articles/statutory-curriculum"),
    source("ni-gcse", ND, "The curriculum for 11 to 16-year-olds", "https://www.nidirect.gov.uk/articles/curriculum-11-16-year-olds"),
    source("ni-assess", ND, "Assessments", "https://www.nidirect.gov.uk/articles/assessments"),
  ],
};
