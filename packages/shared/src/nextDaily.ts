// Walk UTC minutes so missing wall times are skipped. Remember yesterday's
// occurrences too, in case the worker restarted between repeated local times.
export function nextDaily(
  after: Date,
  timezone: string,
  minuteOfDay: number,
): Date {
  if (
    !Number.isFinite(after.getTime()) ||
    !Number.isInteger(minuteOfDay) ||
    minuteOfDay < 0 ||
    minuteOfDay >= 1440
  )
    throw new RangeError("Invalid calendar input");
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const minute = 60000,
    day = 1440 * minute,
    start = Math.floor(+after / minute) * minute;
  const seen = new Set<string>();
  for (let time = start - day; time <= start + 3 * day; time += minute) {
    const parts = Object.fromEntries(
      formatter.formatToParts(time).map((p) => [p.type, p.value]),
    );
    if (Number(parts.hour) * 60 + Number(parts.minute) !== minuteOfDay)
      continue;
    const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
    if (seen.has(dateKey)) continue;
    seen.add(dateKey);
    if (time > +after) return new Date(time);
  }
  throw new RangeError("No daily occurrence found");
}
