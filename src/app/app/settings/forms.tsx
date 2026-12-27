"use client";

import { useActionState } from "react";
import { Field, inputStyles } from "@/components/ui";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { ThemePicker } from "@/components/theme-picker";
import { REGIONS, type RegionId } from "@/lib/regions";
import { COLOR_MODES, type ColorMode, type ThemeId } from "@/lib/themes";
import { invitePerson, saveChild, saveHousehold } from "./actions";

export const CHILD_COLOURS = ["#e57b9a", "#5b9bd8", "#9a74d6", "#e0a050", "#5fae7a", "#d9764a"];

const COLOUR_NAME: Record<string, string> = { "#e57b9a": "Pink", "#5b9bd8": "Blue", "#9a74d6": "Purple", "#e0a050": "Gold", "#5fae7a": "Green", "#d9764a": "Orange" };

export function HouseholdForm(props: {
  name: string;
  region: RegionId;
  localAuthority: string | null;
  theme: ThemeId;
  colorMode: ColorMode;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHousehold, {});
  const e = state.errors ?? {};
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-5">
      <fieldset disabled={props.disabled} className="flex flex-col gap-5">
        <Field label="Household name" name="householdName" error={e.householdName}>
          <input id="householdName" name="householdName" className={inputStyles} defaultValue={props.name} required maxLength={100} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Where you live" name="region" hint="Sets which law, policies and letters you see." error={e.region}>
            <select id="region" name="region" className={inputStyles} defaultValue={props.region}>
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Council" name="localAuthority" error={e.localAuthority}>
            <input id="localAuthority" name="localAuthority" className={inputStyles} defaultValue={props.localAuthority ?? ""} maxLength={120} />
          </Field>
        </div>
        <ThemePicker name="theme" value={props.theme} />
        <Field label="Light or dark" name="colorMode" hint="For these parent pages. Children's screens keep their theme's look." error={e.colorMode}>
          <select id="colorMode" name="colorMode" className={inputStyles} defaultValue={props.colorMode}>
            {COLOR_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <FormMessage state={state} />
        {!props.disabled && <SubmitButton>Save household</SubmitButton>}
      </fieldset>
    </KeepForm>
  );
}

export function ChildForm(props: {
  child?: { id: string; name: string; schoolYear: string | null; dateOfBirth: string | null; theme: ThemeId; colour: string };
  defaultTheme: ThemeId;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveChild, {});
  const e = state.errors ?? {};
  const c = props.child;
  const key = c?.id ?? "new";
  return (
    <KeepForm action={action} pending={pending} clearOn={c ? undefined : state} className="flex flex-col gap-4">
      <fieldset disabled={props.disabled} className="flex flex-col gap-4">
        {c && <input type="hidden" name="id" value={c.id} />}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Name" name={`name-${key}`} error={e.name}>
            <input id={`name-${key}`} name="name" className={inputStyles} defaultValue={c?.name} required maxLength={80} />
          </Field>
          <Field label="School year" name={`schoolYear-${key}`} hint="e.g. Year 1 or P2. Sets their goals. Leave it empty if you're not sure and give their date of birth." error={e.schoolYear}>
            <input id={`schoolYear-${key}`} name="schoolYear" className={inputStyles} defaultValue={c?.schoolYear ?? ""} maxLength={40} />
          </Field>
          <Field label="Date of birth" name={`dateOfBirth-${key}`} error={e.dateOfBirth}>
            <input id={`dateOfBirth-${key}`} name="dateOfBirth" type="date" className={inputStyles} defaultValue={c?.dateOfBirth ?? ""} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Their screen's theme" name={`theme-${key}`}>
            <select id={`theme-${key}`} name="theme" className={inputStyles} defaultValue={c?.theme ?? props.defaultTheme}>
              <option value="chalkboard">Chalkboard</option>
              <option value="paper_crayon">Paper &amp; Crayon</option>
              <option value="garden_path">Garden Path</option>
            </select>
          </Field>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 font-semibold">Colour</legend>
            <div className="flex gap-2">
              {CHILD_COLOURS.map((col) => (
                <label key={col} className="relative">
                  <input type="radio" name="colour" value={col} defaultChecked={(c?.colour ?? CHILD_COLOURS[0]) === col} className="peer sr-only" />
                  <span className="block h-11 w-11 cursor-pointer rounded-full border-4 border-transparent peer-checked:border-ink peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-highlight" style={{ background: col }} />
                  <span className="sr-only">{COLOUR_NAME[col]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <FormMessage state={state} />
        {!props.disabled && <SubmitButton>{c ? "Save" : "Add child"}</SubmitButton>}
      </fieldset>
    </KeepForm>
  );
}

export function InviteForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(invitePerson, {});
  const e = state.errors ?? {};
  return (
    <KeepForm action={action} pending={pending} clearOn={state} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Their email" name="inviteEmail" error={e.email}>
          <input id="inviteEmail" name="email" type="email" className={inputStyles} required />
        </Field>
        <Field label="Role" name="inviteRole" error={e.role}>
          <select id="inviteRole" name="role" className={inputStyles} defaultValue="admin">
            <option value="admin">Teacher: can plan, teach and change settings</option>
            <option value="member">Viewer: can look, not change</option>
          </select>
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Creating…">Create invitation</SubmitButton>
    </KeepForm>
  );
}
