import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { lessons } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { lessonSchema } from "@/activities/schema";
import { Notice } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { lessonFields } from "@/lib/days";
import { canEdit } from "@/lib/roles";
import { LessonBuilder } from "../../builder";
import { builderExtras } from "../../load";

export const metadata = { title: "Edit lesson" };

export default async function EditLessonPage(props: PageProps<"/app/library/lessons/[id]/edit">) {
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return <Notice>Viewers can&apos;t change lessons.</Notice>;
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const [l] = await tx.select().from(lessons).where(eq(lessons.id, id));
    return l ? { l, ...(await builderExtras(tx, ctx.settings.region)) } : null;
  });
  if (!data) notFound();
  return <LessonBuilder id={id} lesson={lessonSchema.parse(lessonFields(data.l))} objectives={data.objectives} childName={data.childName} />;
}
