"use client";

import { setTeacher } from "@/app/app/teach/actions";

export function TeacherPicker({ dayId, current, people }: { dayId: string; current: string | null; people: { id: string; name: string }[] }) {
  return (
    <form action={setTeacher.bind(null, dayId)} className="flex items-center gap-2 text-sm">
      <label htmlFor="teacher" className="font-semibold">
        Teaching today
      </label>
      <select key={current ?? ""} id="teacher" name="teacher" defaultValue={current ?? ""} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="min-h-11 rounded-xl border-2 border-field bg-surface px-3 py-1">
        <option value="">Not decided</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </form>
  );
}
