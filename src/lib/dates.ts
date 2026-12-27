// "Today" in the household's time zone, as YYYY-MM-DD. The server may run in UTC.
export function todayIn(timezone = "Europe/London"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function niceDate(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", opts);
}
