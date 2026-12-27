import { describe, expect, it } from "vitest";
import { fillTemplate, guidePages, letterTemplates, markGaps, parseFrontmatter, policyTemplates, renderMarkdown, sources } from "./content";

describe("guide content", () => {
  it("reads frontmatter with lists", () => {
    const { meta, body } = parseFrontmatter("---\ntitle: The law\nregions: [england, wales]\nsources:\n  - A | https://a.example\n  - B\n---\nHello");
    expect(meta).toEqual({ title: "The law", regions: ["england", "wales"], sources: ["A | https://a.example", "B"] });
    expect(body).toBe("Hello");
  });

  it("has England pages, nine policies and letters, each with a title", () => {
    const pages = guidePages("england");
    expect(pages.map((p) => p.slug)).toContain("the-law");
    expect(pages.every((p) => p.meta.title && p.meta.last_reviewed)).toBe(true);
    expect(sources(pages[0]).every((s) => s.url?.startsWith("https://"))).toBe(true);
    expect(policyTemplates("england")).toHaveLength(9);
    expect(letterTemplates("england").map((l) => l.slug)).toEqual(
      expect.arrayContaining(["deregistration", "council-reply", "subject-access-request", "ehc-needs-assessment", "flexi-schooling", "complaint"]),
    );
  });

  it("covers every nation, with working links between pages and no unfilled words", () => {
    for (const region of ["england", "wales", "scotland", "northern_ireland"]) {
      const pages = guidePages(region);
      expect(pages, region).toHaveLength(8);
      const slugs = pages.map((p) => p.slug);
      for (const p of pages) {
        expect(p.meta.title && p.meta.summary && p.meta.last_reviewed, `${region}/${p.slug}`).toBeTruthy();
        for (const [, href] of p.body.matchAll(/\]\(([\w-]+)\)/g)) expect(slugs, `${region}/${p.slug} links to ${href}`).toContain(href);
      }
      expect(policyTemplates(region)).toHaveLength(9);
      for (const d of [...policyTemplates(region), ...letterTemplates(region)]) expect(JSON.stringify(d), `${region}/${d.slug}`).not.toContain("{{r.");
    }
  });

  it("only offers a nation's own letters and terms", () => {
    const scotland = letterTemplates("scotland").map((l) => l.slug);
    expect(scotland).toContain("consent-to-withdraw");
    expect(scotland).not.toContain("deregistration");
    expect(letterTemplates("northern_ireland").find((l) => l.slug === "complaint")?.meta.title).toBe("Complaint to the Education Authority");
    for (const region of ["wales", "scotland", "northern_ireland"])
      expect(JSON.stringify([...policyTemplates(region), ...letterTemplates(region)]), region).not.toMatch(/EHC|National Curriculum/);
  });

  it("fills placeholders and leaves visible gaps", () => {
    expect(fillTemplate("Dear {{child_name}}, {{child_dob}}", { child_name: "Robin" })).toBe("Dear Robin, [date of birth]");
    expect(markGaps("<p>[Your address]</p>")).toBe('<p><mark class="gap">[Your address]</mark></p>');
  });

  it("never renders raw HTML or script links", () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1)) <img src=x onerror=alert(1)> [ok](the-law)');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('<a href="the-law">ok</a>');
  });
});
