import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { events, evidence, liveState } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { dayActor, preferredActor, loadDay, loadSnapshot, toEvidenceRow, toLiveEvent } from "@/lib/days";
import { DEVICE_COOKIE } from "@/lib/devices";
import { deny } from "@/lib/http";
import { subscribe, type LiveMessage } from "@/lib/live";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/days/[dayId]/live">) {
  const { dayId } = await ctx.params;
  const who = () => dayActor(dayId, req.headers, req.cookies.get(DEVICE_COOKIE)?.value, preferredActor(req));
  const actor = await who();
  if (!actor) return deny(403, "not allowed");
  const hh = actor.householdId;
  const enc = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (!closed) controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      // Handle messages one at a time so the browser sees changes in commit order.
      let chain = Promise.resolve();
      let ready = false;
      const pending: LiveMessage[] = [];
      const handle = (msg: LiveMessage) =>
        (chain = chain
          .then(async () => {
            if (msg.t === "event") {
              const [e] = await withHousehold(hh, (tx) => tx.select().from(events).where(eq(events.id, msg.id)));
              if (e) send("event", toLiveEvent(e));
            } else if (msg.t === "state") {
              const rows = await withHousehold(hh, (tx) => tx.select().from(liveState).where(eq(liveState.dayId, dayId)));
              const row = rows.find((r) => r.key === msg.k);
              send("state", { key: msg.k, value: row?.value ?? null });
            } else if (msg.t === "evidence") {
              const [e] = await withHousehold(hh, (tx) => tx.select().from(evidence).where(eq(evidence.id, msg.id)));
              if (e) send("evidence", toEvidenceRow(e));
            } else if (msg.t === "switch") {
              send("switch", {});
            } else if (msg.t === "day") {
              const d = await withHousehold(hh, (tx) => loadDay(tx, dayId));
              if (d) send("day", { status: d.status, lessons: d.lessons.map((l) => ({ scheduledId: l.scheduledId, status: l.status })) });
            }
          })
          .catch(() => {}));

      const unsub = subscribe(dayId, (msg) => (ready ? handle(msg) : pending.push(msg)));
      const ping = setInterval(async () => {
        // Stops a disconnected screen or a removed person from listening on.
        const still = await who().catch(() => actor);
        if (!still) cleanup();
        else if (!closed) controller.enqueue(enc.encode(": ping\n\n"));
      }, 20_000);
      cleanup = () => {
        if (closed) return;
        closed = true;
        unsub();
        clearInterval(ping);
        try {
          controller.close();
        } catch {}
      };
      req.signal.addEventListener("abort", cleanup);

      const snap = await withHousehold(hh, (tx) => loadSnapshot(tx, dayId));
      send("snapshot", snap);
      ready = true;
      pending.forEach(handle);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
