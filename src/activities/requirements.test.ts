import { describe, expect, it } from "vitest";
import { keyStageOf, subjectRule } from "./requirements";

describe("subject tiers", () => {
  it("treats literacy and numeracy as essential everywhere", () => {
    for (const r of ["england", "wales", "scotland", "northern_ireland"] as const) {
      expect(subjectRule(r, "ks1", "phonics").tier).toBe("essential");
      expect(subjectRule(r, "ks2", "maths").tier).toBe("essential");
    }
  });

  it("recommends RE in England and explains it's outside the National Curriculum", () => {
    const re = subjectRule("england", "ks1", "re");
    expect(re.tier).toBe("recommended");
    expect(re.inSchool).toContain("outside the National Curriculum");
  });

  it("leaves languages optional at KS1 and recommends them at KS2", () => {
    expect(subjectRule("england", "ks1", "languages").tier).toBe("optional");
    expect(subjectRule("england", "ks2", "languages").tier).toBe("recommended");
  });

  it("stops expecting separate phonics lessons after KS1 in England", () => {
    expect(subjectRule("england", "ks2", "phonics").tier).toBe("optional");
    expect(subjectRule("england", "ks2", "reading").tier).toBe("essential");
  });

  it("never says mandatory", () => {
    for (const r of ["england", "wales", "scotland", "northern_ireland"] as const)
      for (const s of ["phonics", "re", "pshe", "languages", "computing"] as const) expect(subjectRule(r, "ks1", s).tier).not.toBe("mandatory");
  });
});

describe("key stage", () => {
  it("reads the school year as typed", () => {
    expect(keyStageOf({ schoolYear: "Year 1", dateOfBirth: null })).toBe("ks1");
    expect(keyStageOf({ schoolYear: "Y4", dateOfBirth: null })).toBe("ks2");
    expect(keyStageOf({ schoolYear: "Reception", dateOfBirth: null })).toBe("eyfs");
    expect(keyStageOf({ schoolYear: "P2", dateOfBirth: null })).toBe("ks1");
  });

  it("falls back to the date of birth", () => {
    // Born March 2021: Year 1 in September 2026.
    expect(keyStageOf({ schoolYear: null, dateOfBirth: "2021-03-10" }, new Date("2026-10-02T12:00:00Z"))).toBe("ks1");
    // Born October 2020 (after 1 September): also Year 1 in 2026-27.
    expect(keyStageOf({ schoolYear: null, dateOfBirth: "2020-10-01" }, new Date("2026-10-02T12:00:00Z"))).toBe("ks1");
    expect(keyStageOf({ schoolYear: null, dateOfBirth: "2018-05-01" }, new Date("2026-10-02T12:00:00Z"))).toBe("ks2");
  });
});
