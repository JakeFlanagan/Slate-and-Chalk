import { Field, inputStyles } from "./ui";
import { ThemePicker } from "./theme-picker";
import { REGIONS } from "@/lib/regions";

export function HouseholdFields({ errors = {} }: { errors?: Record<string, string> }) {
  return (
    <>
      <Field label="Household name" name="householdName" hint="Shown on reports and letters, e.g. The Harpers." error={errors.householdName}>
        <input id="householdName" name="householdName" className={inputStyles} required maxLength={100} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Where you live" name="region" hint="Home education law differs across the UK." error={errors.region}>
          <select id="region" name="region" className={inputStyles} defaultValue="england">
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Council (optional)" name="localAuthority" hint="The one you pay council tax to, e.g. Leeds." error={errors.localAuthority}>
          <input id="localAuthority" name="localAuthority" className={inputStyles} maxLength={120} />
        </Field>
      </div>
      <ThemePicker name="theme" value="chalkboard" />
      <fieldset className="flex flex-col gap-4 rounded-xl border-2 border-dashed border-line p-4">
        <legend className="px-1 font-semibold">Your child</legend>
        <p className="-mt-2 text-sm text-muted">Their age decides which goals you see. You can add more children later, or leave this for now.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Name" name="childName" error={errors.childName}>
            <input id="childName" name="childName" className={inputStyles} maxLength={80} />
          </Field>
          <Field label="School year" name="schoolYear" hint="e.g. Year 1 or P2" error={errors.schoolYear}>
            <input id="schoolYear" name="schoolYear" className={inputStyles} maxLength={40} />
          </Field>
          <Field label="Date of birth" name="dateOfBirth" error={errors.dateOfBirth}>
            <input id="dateOfBirth" name="dateOfBirth" type="date" className={inputStyles} />
          </Field>
        </div>
      </fieldset>
    </>
  );
}
