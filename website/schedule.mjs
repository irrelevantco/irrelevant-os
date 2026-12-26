// The studio confirms Eastern time requests. Neither path reserves a slot.
const eastern = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "2-digit",
  day: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function easternNow(now = new Date()) {
  const parts = Object.fromEntries(
    eastern.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  return {
    date: parts.month + "/" + parts.day + "/" + parts.year,
    time: parts.hour + ":" + parts.minute,
  };
}

/** @param {string} value */
export function parseDate(value) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return null;
  const [month, day, year] = value.split("/").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day));
  return result.getUTCMonth() === month - 1 &&
    result.getUTCDate() === day &&
    result.getUTCFullYear() === year
    ? result
    : null;
}

/** @param {string} preference */
export function scheduleError(preference, now = new Date()) {
  if (preference === "Flexible") return "";
  const [date, time] = preference.split(" ");
  const day = parseDate(date);
  if (!day) return "Enter a real date as MM/DD/YYYY or choose Flexible.";
  const today = easternNow(now);
  if (day < parseDate(today.date)) return "Choose today or a later date.";
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    preference !== date + " " + time + " ET"
  )
    return "Choose a time or select Flexible.";
  const [h, m] = time.split(":").map(Number);
  // Check both possible Eastern offsets, including the spring daylight-saving gap.
  for (const offset of [4, 5]) {
    const instant = new Date(day.getTime() + ((h + offset) * 60 + m) * 60000);
    const local = easternNow(instant);
    if (local.date === date && local.time === time)
      return instant > now ? "" : "Choose a future time or select Flexible.";
  }
  return "The clocks change that day. Choose another time.";
}
