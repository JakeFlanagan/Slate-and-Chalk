import { NextResponse, type NextRequest } from "next/server";
import { evidence } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { dayActor, preferredActor, loadDay, toEvidenceRow } from "@/lib/days";
import { DEVICE_COOKIE } from "@/lib/devices";
import { deny, readForm, sameOrigin } from "@/lib/http";
import { notify } from "@/lib/live";
import { putFile, sniffImage } from "@/lib/storage";

const MAX_PHOTO = 15 * 1024 * 1024;

export async function POST(req: NextRequest, ctx: RouteContext<"/api/days/[dayId]/evidence">) {
  const { dayId } = await ctx.params;
  if (!sameOrigin(req)) return deny(403, "bad origin");
  const actor = await dayActor(dayId, req.headers, req.cookies.get(DEVICE_COOKIE)?.value, preferredActor(req));
  if (!actor || actor.type === "child") return deny(403, "not allowed");
  if (!actor.canEdit) return deny(403, "Viewers can't add evidence.");

  if (Number(req.headers.get("content-length") ?? 0) > MAX_PHOTO + 100_000) return deny(413, "That file is too big (15 MB at most).");
  const form = await readForm(req, MAX_PHOTO + 100_000);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) return deny(400, "no file");
  if (file.size > MAX_PHOTO) return deny(413, "That file is too big.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return deny(415, "Only photos (JPEG, PNG, WebP, HEIC) can be uploaded.");

  const lessonId = String(form.get("lessonId") ?? "") || null;
  const activityId = String(form.get("activityId") ?? "") || null;
  const caption = String(form.get("caption") ?? "").slice(0, 200) || null;

  const result = await withHousehold(actor.householdId, async (tx) => {
    const day = await loadDay(tx, dayId);
    if (!day) return null;
    const lesson = lessonId ? day.lessons.find((l) => l.lessonId === lessonId) : undefined;
    if (lessonId && !lesson) return null;
    if (activityId && !lesson?.activities.some((a) => a.id === activityId)) return null;

    const key = await putFile(actor.householdId, type.ext, bytes);
    const [row] = await tx
      .insert(evidence)
      .values({
        householdId: actor.householdId,
        childId: day.child.id,
        dayId,
        scheduledLessonId: lesson?.scheduledId ?? null,
        activityId,
        kind: "photo",
        storageKey: key,
        mime: type.mime,
        bytes: bytes.length,
        caption,
        subject: lesson?.subject ?? null,
        objectiveCodes: lesson?.objectives ?? [],
        takenOn: day.date,
        createdBy: actor.userId,
      })
      .returning();
    await notify(tx, { d: dayId, t: "evidence", id: row.id });
    return row;
  });
  if (!result) return deny(400, "That lesson or activity isn't on this day.");
  return NextResponse.json({ evidence: toEvidenceRow(result) });
}
