import { describe, expect, it, vi } from "vitest";
import { keyStageOf, yearOf, type KeyStage, type Region } from "@/activities/requirements";
import { NATIONS, requirementsFor } from "./index";
import { checkForUpdates, govukSources } from "./updates";

const REGIONS: Region[] = ["england", "wales", "scotland", "northern_ireland"];
const STAGES: Record<KeyStage, number[]> = { eyfs: [0], ks1: [1, 2], ks2: [3, 4, 5, 6], ks3: [7, 8, 9], ks4: [10, 11] };
const HOSTS = [
  "www.gov.uk",
  "assets.publishing.service.gov.uk",
  "www.legislation.gov.uk",
  "www.gov.wales",
  "hwb.gov.wales",
  "qualifications.wales",
  "www.gov.scot",
  "education.gov.scot",
  "www.mygov.scot",
  "www.nidirect.gov.uk",
  "www.education-ni.gov.uk",
];
const titles = (region: Region, ks: KeyStage, year?: number | null) => requirementsFor(region, ks, year).stage.map((r) => r.title);

describe("official requirements", () => {
  it("covers every nation, stage and year, with a listed source for each rule", () => {
    for (const region of REGIONS)
      for (const [ks, years] of Object.entries(STAGES) as [KeyStage, number[]][])
        for (const year of [undefined, null, ...years]) {
          const { legal, stage, sources } = requirementsFor(region, ks, year);
          const at = `${region} ${ks} ${year}`;
          expect(legal.length, at).toBeGreaterThan(9);
          expect(stage.length, at).toBeGreaterThan(1);
          expect(legal[0].must, at).toBe(true);
          expect(stage.some((r) => r.must), at).toBe(false);
          expect(new Set(sources.map((s) => s.id)), at).toEqual(new Set([...legal, ...stage].map((r) => r.source)));
        }
  });

  it("uses each source, once, over https and from an official site", () => {
    const ids = new Set<string>();
    for (const [region, n] of Object.entries(NATIONS)) {
      const used = new Set([...n.legal, ...n.stage].map((r) => r.source));
      for (const s of n.sources) {
        const url = new URL(s.url);
        expect(url.protocol, s.id).toBe("https:");
        expect(HOSTS, s.id).toContain(url.hostname);
        expect(s.checkedOn, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(used.has(s.id), `${region} never uses ${s.id}`).toBe(true);
        expect(ids.has(s.id), s.id).toBe(false);
        ids.add(s.id);
      }
      const known = new Set(n.sources.map((s) => s.id));
      for (const r of [...n.legal, ...n.stage]) expect(known.has(r.source), r.title).toBe(true);
    }
  });

  it("filters by school year", () => {
    expect(titles("england", "ks2", 4)).toContain("Year 4 times tables check");
    expect(titles("england", "ks2", 4)).not.toContain("Year 6 tests (SATs)");
    expect(titles("england", "ks2")).toEqual(expect.arrayContaining(["Year 4 times tables check", "Year 6 tests (SATs)"]));
    expect(titles("england", "ks1", 2)).toContain("Year 1 phonics check");
    expect(titles("wales", "ks1", 1)).not.toContain("Reading and number checks");
    expect(titles("scotland", "ks2", 3)).toContain("First level");
    expect(titles("scotland", "ks2", 4)).not.toContain("First level");
    expect(titles("northern_ireland", "ks1", 1)).toContain("Foundation Stage");
    expect(requirementsFor("england", "ks4").legal.map((r) => r.title)).toContain("After 16");
    expect(requirementsFor("england", "ks1").legal.map((r) => r.title)).not.toContain("After 16");
  });

  it("says the new registers haven't started, and marks consent for special schools as required", () => {
    const { legal } = requirementsFor("england", "ks2");
    expect(legal.find((r) => r.title.startsWith("Coming later: a register"))).toMatchObject({ must: false, text: expect.stringContaining("not in force yet") });
    expect(legal.find((r) => r.title === "Leaving a special school needs consent")?.must).toBe(true);
    expect(requirementsFor("scotland", "ks2").legal.find((r) => r.title === "Leaving a council school needs consent")?.must).toBe(true);
  });

  it("counts Northern Ireland's years one ahead", () => {
    const child = (schoolYear: string) => ({ schoolYear, dateOfBirth: null });
    expect(yearOf(child("Year 10"), "northern_ireland")).toBe(9);
    expect(keyStageOf(child("Year 10"), undefined, "northern_ireland")).toBe("ks3");
    expect(keyStageOf(child("Year 10"), undefined, "england")).toBe("ks4");
    expect(yearOf(child("P1"), "northern_ireland")).toBe(0);
    expect(yearOf({ schoolYear: null, dateOfBirth: null })).toBeNull();
  });
});

const reply = (at: unknown) => new Response(JSON.stringify({ public_updated_at: at }));

describe("checking GOV.UK for changes", () => {
  it("lists only pages changed since they were checked, and sends nothing personal", async () => {
    const fetcher = vi.fn<typeof fetch>(async (url) => reply(String(url).endsWith("/national-curriculum") ? "2027-02-01T09:00:00Z" : "2020-01-01T09:00:00Z"));
    const r = await checkForUpdates("england", fetcher);
    expect(r).toMatchObject({ failed: 0, checked: govukSources("england").length });
    expect(r.changed.map((s) => [s.id, s.changedOn])).toEqual([["en-nc", "2027-02-01"]]);
    for (const [url, init] of fetcher.mock.calls) {
      expect(String(url)).toMatch(/^https:\/\/www\.gov\.uk\/api\/content\//);
      expect(init).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer", redirect: "manual" });
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(Object.keys(init?.headers ?? {})).toEqual(["Accept", "User-Agent"]);
    }
  });

  it("copes with being offline, errors and odd answers", async () => {
    const all = govukSources("england").length;
    const bad: (typeof fetch)[] = [
      async () => Promise.reject(new TypeError("fetch failed")),
      async () => new Response("no", { status: 503 }),
      async () => new Response("<html>"),
      async () => reply(null),
    ];
    for (const f of bad) expect(await checkForUpdates("england", f)).toEqual({ changed: [], checked: 0, failed: all });
  });

  it("gives up after five seconds", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => AbortSignal.abort(new DOMException("Too slow", "TimeoutError")));
    const slow: typeof fetch = (_url, init) => new Promise((_, reject) => (init?.signal?.aborted ? reject(init.signal.reason) : undefined));
    expect(await checkForUpdates("england", slow)).toMatchObject({ checked: 0, changed: [] });
    expect(timeout).toHaveBeenCalledWith(5000);
    timeout.mockRestore();
  });

  it("follows a redirect within GOV.UK, once, and never off it", async () => {
    const to = (location: string) => new Response(null, { status: 303, headers: { location } });
    const inside: typeof fetch = async (url) => (String(url).endsWith("/school-starting-age") ? to("https://www.gov.uk/api/content/schools-admissions") : reply("2020-01-01T00:00:00Z"));
    expect((await checkForUpdates("england", inside)).failed).toBe(0);
    const outside = vi.fn<typeof fetch>(async () => to("https://example.com/api/content/x"));
    expect((await checkForUpdates("england", outside)).checked).toBe(0);
    expect(outside.mock.calls.every(([u]) => String(u).startsWith("https://www.gov.uk/"))).toBe(true);
  });

  it("has nothing to ask where a nation has no GOV.UK pages", async () => {
    const fetcher = vi.fn<typeof fetch>();
    expect(await checkForUpdates("scotland", fetcher)).toEqual({ changed: [], checked: 0, failed: 0 });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
