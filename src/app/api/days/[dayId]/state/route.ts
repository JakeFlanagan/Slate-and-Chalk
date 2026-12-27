import { NextResponse, type NextRequest } from "next/server";
import { dayActor, preferredActor } from "@/lib/days";
import { DEVICE_COOKIE } from "@/lib/devices";
import { deny, readJson, sameOrigin } from "@/lib/http";
import { setState, stateInput } from "@/lib/record";

export async function POST(req: NextRequest, ctx: RouteContext<"/api/days/[dayId]/state">) {
  const { dayId } = await ctx.params;
  if (!sameOrigin(req)) return deny(403, "bad origin");
  const actor = await dayActor(dayId, req.headers, req.cookies.get(DEVICE_COOKIE)?.value, preferredActor(req));
  if (!actor) return deny(403, "not allowed");
  let parsed;
  try {
    parsed = stateInput.safeParse(await readJson(req));
  } catch {
    return deny(400, "bad request");
  }
  if (!parsed.success) return deny(400, "bad state");
  const r = await setState(actor, dayId, parsed.data.key, parsed.data.value);
  if ("error" in r) return deny(400, r.error);
  return NextResponse.json(r);
}
