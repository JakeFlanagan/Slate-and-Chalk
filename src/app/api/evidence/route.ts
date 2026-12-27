import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { children, evidence } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { SUBJECT_IDS } from "@/activities/subjects";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { deny, readForm, sameOrigin } from "@/lib/http";
import { canEdit } from "@/lib/roles";
import { isISODate } from "@/plan/dates";
import { putFile, sniffImage } from "@/lib/storage";

const MAX_FILE = 15 * 1024 * 1024;
const MAX_UPLOAD = 150 * 1024 * 1024;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return deny(403, "bad origin");
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return deny(403, "Viewers can't add evidence.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD) return deny(413, "That's too much at once. Try fewer files.");
  const form = await readForm(req, MAX_UPLOAD);
  const files = form?.getAll("file").filter((f): f is File => f instanceof File && f.size > 0) ?? [];
  if (!form || !files.length) return deny(400, "Choose a photo first.");
  const childId = String(form.get("childId") ?? "");
  const subject = String(form.get("subject") ?? "");
  const takenOn = String(form.get("takenOn") ?? "") || todayIn(ctx.settings.timezone);
  const caption = String(form.get("caption") ?? "").trim().slice(0, 200) || null;
  if (!isISODate(takenOn)) return deny(400, "That date doesn't look right.");
  if (subject && !(SUBJECT_IDS as readonly string[]).includes(subject)) return deny(400, "Unknown subject.");

  const parsed: { bytes: Uint8Array; type: { ext: string; mime: string }; kind: "photo" | "file" }[] = [];
  for (const f of files) {
    if (f.size > MAX_FILE) return deny(413, `${f.name} is too big (15 MB at most).`);
    const bytes = new Uint8Array(await f.arrayBuffer());
    const pdf = bytes.length > 4 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
    const type = pdf ? { ext: "pdf", mime: "application/pdf" } : sniffImage(bytes);
    if (!type) return deny(415, `${f.name}: only photos (JPEG, PNG, WebP, HEIC) or PDFs.`);
    parsed.push({ bytes, type, kind: pdf ? ("file" as const) : ("photo" as const) });
  }

  const ids = await withHousehold(ctx.householdId, async (tx) => {
    const [c] = await tx.select({ id: children.id }).from(children).where(eq(children.id, childId));
    if (!c) return null;
    const out: string[] = [];
    for (const p of parsed) {
      const key = await putFile(ctx.householdId, p.type.ext, p.bytes);
      const [row] = await tx
        .insert(evidence)
        .values({
          householdId: ctx.householdId,
          childId,
          kind: p.kind,
          storageKey: key,
          mime: p.type.mime,
          bytes: p.bytes.length,
          caption,
          subject: subject || null,
          takenOn,
          createdBy: ctx.user.id,
        })
        .returning({ id: evidence.id });
      out.push(row.id);
    }
    await audit(tx, ctx.householdId, ctx.user.id, "evidence.add", childId, { count: out.length });
    return out;
  });
  if (!ids) return deny(400, "Pick a child.");
  return NextResponse.json({ ids });
}
