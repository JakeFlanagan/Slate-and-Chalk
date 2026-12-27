import type { NextRequest } from "next/server";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { evidence } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { dayActor, signedInMember } from "@/lib/days";
import { DEVICE_COOKIE, deviceFromToken } from "@/lib/devices";
import { deny } from "@/lib/http";
import { fileStream } from "@/lib/storage";
import { isUuid } from "@/lib/validation";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/evidence/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return deny(404, "not found");

  const m = await signedInMember(req.headers);
  let row: typeof evidence.$inferSelect | undefined;
  if (m) [row] = await withHousehold(m.householdId, (tx) => tx.select().from(evidence).where(eq(evidence.id, id)));
  if (!row) {
    const device = await deviceFromToken(req.cookies.get(DEVICE_COOKIE)?.value);
    if (device) {
      [row] = await withHousehold(device.householdId, (tx) => tx.select().from(evidence).where(eq(evidence.id, id)));
      if (row && (row.childId !== device.childId || !row.dayId || !(await dayActor(row.dayId, req.headers)))) row = undefined;
    }
  }
  if (!row) return deny(404, "not found");
  // Kept by the browser, but asked for again each time, so signing out or being removed takes effect.
  const caching = { "Cache-Control": "private, no-cache", ETag: `"${row.id}"` };
  if (req.headers.get("if-none-match") === caching.ETag) return new Response(null, { status: 304, headers: caching });
  const file = await fileStream(row.storageKey).catch(() => null);
  if (!file) return deny(404, "not found");
  const { stream, size } = file;
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": row.mime,
      "Content-Length": String(size),
      ...caching,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
