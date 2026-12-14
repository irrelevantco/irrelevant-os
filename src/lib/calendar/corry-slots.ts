// All configured work hours fall within the same UTC and Eastern calendar date.
export const ZONE = "America/New_York",
  HOURS = { weekday: [9, 17], saturday: [9, 13] },
  TRAVEL = 60;
export const territory =
  /\b(?:Corry|Erie|Meadville|Warren|Titusville|Edinboro|North East|Union City|Jamestown)\b/i;
const minute = 60000;
export function later(day: string, n: number) {
  const date = new Date(day + "T12:00Z");
  date.setUTCDate(date.getUTCDate() + n);
  if (!date.getUTCDay()) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
export const visitLabel = (start: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(start));
export function slots(
  busy: { start: string; end: string }[],
  now = new Date(),
  limit = 3,
) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    hourCycle: "h23",
    hour: "2-digit",
  });
  const result: string[] = [];
  for (
    let t =
      Math.ceil((now.getTime() + TRAVEL * minute) / (30 * minute)) *
      30 *
      minute;
    t < now.getTime() + 14 * 86400000;
    t += 30 * minute
  ) {
    const date = new Date(t),
      dow = date.getUTCDay(),
      hour = Number(fmt.format(date));
    const [open, close] = dow === 6 ? HOURS.saturday : HOURS.weekday;
    if (
      !dow ||
      hour < open ||
      hour >= close ||
      busy.some(
        (b) =>
          Date.parse(b.start) < t + (TRAVEL + 15) * minute &&
          Date.parse(b.end) > t - TRAVEL * minute,
      )
    )
      continue;
    result.push(date.toISOString());
    if (result.length === limit) break;
  }
  return result;
}
