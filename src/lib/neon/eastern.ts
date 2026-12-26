// Date-only keys for the schedule, including the hours after UTC midnight.
export function easternDay(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/New_York",
  }).format(now);
}

// Event timestamps have already been converted to Eastern wall time by PostgreSQL.
export function easternClock(time: string) {
  const hour = Number(time.slice(11, 13));
  return (hour % 12 || 12) + time.slice(13, 16) + (hour < 12 ? " AM" : " PM");
}
