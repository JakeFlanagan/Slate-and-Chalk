import { source, type Nation } from "./nation";

const SG = "Scottish Government";
const ES = "Education Scotland";
const LEG = "legislation.gov.uk";

export const scotland: Nation = {
  legal: [
    {
      title: "Your child must get a suitable education",
      text: "Section 30 of the Education (Scotland) Act 1980 puts this duty on you, the parent. While your child is of school age you must provide an efficient education that suits their age, ability and aptitude, by sending them to a council school or \"by other means\". Home education is the \"other means\".",
      must: true,
      source: "sc-act-30",
    },
    {
      title: "When the duty starts",
      text: "School age starts at five. A child who isn't five yet when the school year starts in their area counts as five from the next school start date.",
      must: false,
      source: "sc-act-32",
    },
    {
      title: "When the duty ends",
      text: "If your child turns 16 between 1 March and 30 September, they can leave after 31 May that year. If they turn 16 between 1 October and the end of February, they can leave at the start of the Christmas holidays in that school year.",
      must: false,
      source: "sc-leaving",
    },
    {
      title: "Leaving a council school needs consent",
      text: "If your child has been going to a council school (the law calls it a \"public school\"), you need the council's consent to withdraw them, whether it is mainstream or special. The council must not refuse without good reason, and should aim to decide within six weeks. You don't have to say why you want to home educate, but it can ask how you plan to do it.",
      must: true,
      source: "sc-act-35",
    },
    {
      title: "When you don't need consent",
      text: "You don't need consent if your child has never been to a council school, or not in this council's area. The same goes if they are at an independent school, have finished primary and not started secondary, their school has closed, or they aren't school age yet. Home education itself never needs consent.",
      must: false,
      source: "sc-guide-3",
    },
    {
      title: "Registering with the council",
      text: "There is no register to join. If you don't need consent to withdraw your child, you don't have to tell the council that you home educate. The guidance encourages you to.",
      must: false,
      source: "sc-guide-3",
    },
    {
      title: "If the council gets in touch",
      text: "Councils have no duty to keep checking on home education. The guidance recommends a yearly conversation, but the law doesn't require one. Replying in writing keeps things clear.",
      must: false,
      source: "sc-guide-4",
    },
    {
      title: "If the council sends a formal notice",
      text: "If the council isn't satisfied that your child is getting an efficient, suitable education, it must send you a notice (section 37). You get 7 to 14 days to give information. You can choose to do it in writing or in person.",
      must: false,
      source: "sc-act-37",
    },
    {
      title: "If you get an attendance order",
      text: "If you don't satisfy the council, it must make an attendance order naming a school your child has to go to. Not following it is an offence unless the court accepts you have a reasonable excuse. You can appeal to the sheriff within 14 days of getting it.",
      must: true,
      source: "sc-act-38",
    },
    {
      title: "No set curriculum, timetable or terms",
      text: "The law asks for an efficient and suitable education. It doesn't make you follow Curriculum for Excellence or keep school hours or terms. The guidance says no one approach is better than another.",
      must: false,
      source: "sc-guide-6",
    },
    {
      title: "Additional support needs",
      text: "You can home educate a child with additional support needs (ASN). Once you do, the council no longer has a legal duty to give extra support. You can ask, and it can choose to help.",
      must: false,
      source: "sc-guide-5",
    },
    {
      title: "Exams, and who pays",
      text: "Your child doesn't have to take any exams. If they do, you find a centre that will enter them, and you pay. The guidance suggests councils help families reach exam centres where they can.",
      must: false,
      source: "sc-mygov",
    },
  ],
  stage: [
    {
      title: "The eight curriculum areas",
      text: "Schools follow Curriculum for Excellence. Its areas are expressive arts, health and wellbeing, languages, mathematics, religious and moral education, sciences, social studies and technologies. Literacy, numeracy, and health and wellbeing run through everything. None of it binds you at home.",
      must: false,
      source: "sc-areas",
    },
    {
      title: "Early level",
      text: "This covers nursery to the end of P1 for most children. It is a guide, and children move at their own pace.",
      must: false,
      source: "sc-levels",
      ks: ["eyfs"],
    },
    {
      title: "First level",
      text: "This covers P2 to P4 for most children. It is a guide, and children move at their own pace.",
      must: false,
      source: "sc-levels",
      ks: ["ks1", "ks2"],
      years: [1, 2, 3],
    },
    {
      title: "Second level",
      text: "This covers P5 to P7 for most children. It is a guide, and children move at their own pace.",
      must: false,
      source: "sc-levels",
      ks: ["ks2"],
      years: [4, 5, 6],
    },
    {
      title: "Third and fourth levels",
      text: "These cover S1 to S3 for most young people. Most will do some work at fourth level before the end of S3. It is a guide, and everyone moves at their own pace.",
      must: false,
      source: "sc-levels",
      ks: ["ks3"],
    },
    {
      title: "The senior phase",
      text: "From S4 to S6 young people work towards qualifications, such as National 5s and then Highers. Your child doesn't have to take any. If they want to, ask early which centres will enter a home-educated child, as it can be hard to find one.",
      must: false,
      source: "sc-levels",
      ks: ["ks4"],
    },
    {
      title: "National literacy and numeracy assessments",
      text: "Children at council schools take short online assessments in P1, P4, P7 and S3. They help the teacher see what to work on. There is no pass or fail. Home-educated children don't have to do them.",
      must: false,
      source: "sc-nsa",
      ks: ["eyfs", "ks2", "ks3"],
      years: [0, 3, 6, 9],
    },
  ],
  sources: [
    source("sc-act-30", LEG, "Education (Scotland) Act 1980, section 30", "https://www.legislation.gov.uk/ukpga/1980/44/section/30"),
    source("sc-act-32", LEG, "Education (Scotland) Act 1980, section 32 (starting dates)", "https://www.legislation.gov.uk/ukpga/1980/44/section/32"),
    source("sc-leaving", "mygov.scot", "Leaving school", "https://www.mygov.scot/leave-school-options"),
    source("sc-act-35", LEG, "Education (Scotland) Act 1980, section 35 (consent to withdraw)", "https://www.legislation.gov.uk/ukpga/1980/44/section/35"),
    source("sc-act-37", LEG, "Education (Scotland) Act 1980, section 37 (notices)", "https://www.legislation.gov.uk/ukpga/1980/44/section/37"),
    source("sc-act-38", LEG, "Education (Scotland) Act 1980, section 38 (attendance orders)", "https://www.legislation.gov.uk/ukpga/1980/44/section/38"),
    source("sc-guide-3", SG, "Home education guidance: withdrawing a child from school", "https://www.gov.scot/publications/home-education-guidance-2/pages/3/"),
    source("sc-guide-4", SG, "Home education guidance: contact with the council", "https://www.gov.scot/publications/home-education-guidance-2/pages/4/"),
    source("sc-guide-5", SG, "Home education guidance: support", "https://www.gov.scot/publications/home-education-guidance-2/pages/5/"),
    source("sc-guide-6", SG, "Home education guidance: what a suitable education looks like", "https://www.gov.scot/publications/home-education-guidance-2/pages/6/"),
    source("sc-mygov", "mygov.scot", "Home education", "https://www.mygov.scot/learning-home-education/home-education"),
    source("sc-areas", ES, "What is Curriculum for Excellence?", "https://education.gov.scot/curriculum-for-excellence/about-curriculum-for-excellence/what-is-curriculum-for-excellence/"),
    source("sc-levels", ES, "Curriculum levels", "https://education.gov.scot/parentzone/curriculum-in-scotland/curriculum-levels/"),
    source("sc-nsa", SG, "National standardised assessments: purpose and use", "https://www.gov.scot/publications/scottish-national-standardised-assessments-purpose-and-use/"),
  ],
};
