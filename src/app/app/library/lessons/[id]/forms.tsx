"use client";

import { useActionState } from "react";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { Button, inputStyles } from "@/components/ui";
import { deleteLessonAction, putOnDayAction } from "../actions";

export function PutOnDayForm({ lessonId, kids, today }: { lessonId: string; kids: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(putOnDayAction.bind(null, lessonId), {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 font-semibold">
          For
          <select name="childId" className={inputStyles}>
            {kids.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-semibold">
          Date
          <input type="date" name="date" min={today} defaultValue={today} required className={inputStyles} />
        </label>
        <label className="flex flex-col gap-1 font-semibold">
          Time (optional)
          <input type="time" name="startsAt" className={inputStyles} />
        </label>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Adding…">Add to this day</SubmitButton>
    </KeepForm>
  );
}

export function DeleteLesson({ lessonId, title }: { lessonId: string; title: string }) {
  const [state, action, pending] = useActionState<FormState>(deleteLessonAction.bind(null, lessonId), {});
  return (
    <KeepForm action={action} pending={pending} onSubmit={(e) => !confirm(`Delete "${title}"?`) && e.preventDefault()} className="flex flex-col items-end gap-2 self-end">
      <FormMessage state={state} />
      <Button variant="ghost" type="submit" className="text-bad underline">
        Delete this lesson
      </Button>
    </KeepForm>
  );
}
