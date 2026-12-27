import { THEMES, type ThemeId } from "@/lib/themes";

export function ThemePicker({ name, value }: { name: string; value: ThemeId }) {
  return (
    <fieldset className="@container flex flex-col gap-2">
      <legend className="mb-1.5 font-semibold">Theme</legend>
      <div className="grid gap-3 @3xl:grid-cols-3">
        {THEMES.map((t) => (
          <label
            key={t.id}
            data-theme={t.id}
            data-mode="light"
            className="card flex cursor-pointer flex-col gap-2 p-4 text-ink has-[:checked]:outline has-[:checked]:outline-4 has-[:checked]:outline-highlight"
          >
            <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <input type="radio" name={name} value={t.id} defaultChecked={t.id === value} className="h-5 w-5 accent-[var(--accent)]" />
              <span className="font-display text-2xl leading-tight">{t.name}</span>
              <span className="ml-auto flex w-32 gap-1" aria-hidden="true">
                {t.swatches.map((c) => (
                  <span key={c} className="h-5 flex-1 rounded" style={{ background: c }} />
                ))}
              </span>
            </span>
            <span className="text-sm text-muted">{t.blurb}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
