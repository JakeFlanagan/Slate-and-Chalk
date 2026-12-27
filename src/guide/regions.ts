const ENGLAND = {
  authority: "council",
  curriculum: "The National Curriculum",
  curriculum_in: "the National Curriculum",
  stage: "key stage",
  vetting: "DBS-checked",
  childcare: "council children's services",
  review_month: "July",
  checks: "- [e.g. a past phonics screening check paper at home in Year 1]\n- [e.g. past key stage tests from gov.uk at the end of a key stage]",
  needs: "special educational needs",
  needs_title: "Special Educational Needs",
  plan: "EHC plan",
  needs_request: "Parents can ask the council for an **EHC needs assessment** directly, even when home educating.",
};

const WORDS: Record<string, typeof ENGLAND> = {
  england: ENGLAND,
  wales: {
    ...ENGLAND,
    curriculum: "The Curriculum for Wales",
    curriculum_in: "the Curriculum for Wales",
    stage: "progression step",
    checks: "- [e.g. a reading or maths check from a scheme you use, once a year]",
    needs: "additional learning needs",
    needs_title: "Additional Learning Needs",
    plan: "individual development plan",
    needs_request: "Parents can ask the council to decide whether a child has **additional learning needs**, even when home educating.",
  },
  scotland: {
    ...ENGLAND,
    curriculum: "Curriculum for Excellence",
    curriculum_in: "Curriculum for Excellence",
    stage: "level",
    vetting: "PVG scheme",
    childcare: "council social work",
    review_month: "June",
    checks: "- [e.g. a reading or maths check from a scheme you use, once a year]",
    needs: "additional support needs",
    needs_title: "Additional Support Needs",
    plan: "co-ordinated support plan",
    needs_request: "Parents can ask the council to find out whether a home-educated child has **additional support needs**. It can choose whether to help.",
  },
  northern_ireland: {
    ...ENGLAND,
    authority: "Education Authority",
    curriculum: "The Northern Ireland Curriculum",
    curriculum_in: "the Northern Ireland Curriculum",
    vetting: "AccessNI-checked",
    childcare: "health and social care trust gateway service",
    review_month: "June",
    checks: "- [e.g. a reading or maths check from a scheme you use, once a year]",
    plan: "statement of special educational needs",
    needs_request: "Parents can ask the Education Authority for a **statutory assessment**, even when home educating.",
  },
};

export const regionWords = (region: string) => WORDS[region] ?? ENGLAND;

export const DISCLAIMER =
  "Written in plain English from the law and official guidance, and checked on the date shown. It isn't legal advice: check the sources before relying on it, especially if things are getting formal with the council or Education Authority.";
