import { Readable } from "node:stream";
import { sql } from "drizzle-orm";
import { Zip, ZipDeflate, ZipPassThrough } from "fflate";
import { evidence, lessons, units, unitLessons, curricula, objectives, TENANT_TABLES } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { deny } from "@/lib/http";
import { isOwner } from "@/lib/roles";
import { todayIn } from "@/lib/dates";
import { readFileBytes } from "@/lib/storage";
import { HOUR, withinLimits } from "@/lib/rate-limit";

// Left out of the export: they're keys to the account, not records.
const PRIVATE = new Set(["pairing_codes", "devices"]);
const OWN = { lessons, units, unit_lessons: unitLessons, curricula, objectives };

async function* files(householdId: string): AsyncGenerator<{ name: string; bytes: Uint8Array; squash: boolean }> {
  const enc = new TextEncoder();
  const json = (name: string, rows: unknown) => ({ name: `records/${name}.json`, bytes: enc.encode(JSON.stringify(rows, null, 2)), squash: true });
  for (const table of [...TENANT_TABLES, ...Object.keys(OWN)]) {
    if (PRIVATE.has(table)) continue;
    const r = await withHousehold(householdId, (tx) => tx.execute(sql`select * from ${sql.identifier(table)} where household_id = ${householdId}`));
    if (r.rows.length) yield json(table, r.rows);
  }
  const photos = await withHousehold(householdId, (tx) => tx.select({ key: evidence.storageKey, takenOn: evidence.takenOn, id: evidence.id }).from(evidence));
  for (const p of photos) {
    const bytes = await readFileBytes(p.key).catch(() => null);
    if (bytes) yield { name: `evidence/${p.takenOn}-${p.id}.${p.key.split(".").pop()}`, bytes: new Uint8Array(bytes), squash: false };
  }
}

export async function GET() {
  const ctx = await requireHousehold();
  if (!isOwner(ctx.role)) return deny(403, "Only the household owner can export everything.");
  if (!(await withinLimits([`export:${ctx.householdId}`, 10, HOUR]))) return deny(429, "That's a lot of exports. Try again in an hour.");
  async function* zip() {
    let out: Uint8Array[] = [];
    let failed: Error | null = null;
    const z = new Zip((err, chunk) => (err ? (failed = err) : out.push(chunk)));
    for await (const f of files(ctx.householdId)) {
      const entry = f.squash ? new ZipDeflate(f.name, { level: 6 }) : new ZipPassThrough(f.name);
      z.add(entry);
      entry.push(f.bytes, true);
      if (failed) throw failed;
      yield* out;
      out = [];
    }
    z.end();
    yield* out;
  }
  return new Response(Readable.toWeb(Readable.from(zip())) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="slate-chalk-${todayIn(ctx.settings.timezone)}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
