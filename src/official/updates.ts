import type { Region } from "@/activities/requirements";
import { NATIONS } from "./index";
import type { Source } from "./types";

const TIMEOUT_MS = 5000;
const HOST = "https://www.gov.uk";

export type UpdateCheck = { changed: (Source & { changedOn: string })[]; checked: number; failed: number };

export const govukSources = (region: Region): Source[] => NATIONS[region].sources.filter((s) => s.url.startsWith(`${HOST}/`));

async function lastChanged(s: Source, fetcher: typeof fetch, signal: AbortSignal): Promise<string> {
  const ask = (path: string) =>
    fetcher(`${HOST}/api/content${path}`, {
      cache: "no-store",
      credentials: "omit",
      redirect: "manual",
      referrerPolicy: "no-referrer",
      headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
      signal,
    });
  let res = await ask(new URL(s.url).pathname);
  // One part of a longer guide points to the guide itself. Never follow it off GOV.UK.
  if (res.status >= 300 && res.status < 400) {
    const to = new URL(res.headers.get("location") ?? "", HOST);
    if (to.origin !== HOST || !to.pathname.startsWith("/api/content/")) throw new Error("Unexpected redirect");
    res = await ask(to.pathname.slice("/api/content".length));
  }
  if (!res.ok) throw new Error(`GOV.UK answered ${res.status}`);
  const at = ((await res.json()) as { public_updated_at?: unknown } | null)?.public_updated_at;
  if (typeof at !== "string" || Number.isNaN(Date.parse(at))) throw new Error("No date on the page");
  return new Date(at).toISOString().slice(0, 10);
}

export async function checkForUpdates(region: Region, fetcher: typeof fetch = fetch): Promise<UpdateCheck> {
  const sources = govukSources(region);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const results = await Promise.allSettled(sources.map((s) => lastChanged(s, fetcher, signal)));
  const changed = results.flatMap((r, i) => (r.status === "fulfilled" && r.value > sources[i].checkedOn ? [{ ...sources[i], changedOn: r.value }] : []));
  const failed = results.filter((r) => r.status === "rejected").length;
  return { changed, checked: sources.length - failed, failed };
}
