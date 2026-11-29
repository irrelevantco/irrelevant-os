import { z } from "zod";
export const workflowSchema = z.enum(["agency", "company", "creator"]);
export type StudioWorkflow = z.infer<typeof workflowSchema>;
export const preferencesSchema = z.object({
  workflow: workflowSchema,
  payroll_provider: z.enum(["undecided", "existing", "accountant"]),
  payroll_cadence: z.enum(["weekly", "biweekly", "semimonthly", "monthly"]),
});
export const employeeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  work_email: z.union([z.email().max(254), z.literal("")]),
  employee_code: z.string().trim().max(40),
  department: z.string().trim().max(100),
  status: z.enum(["active", "inactive"]),
});
export const shiftSchema = z
  .object({
    employee_id: z.uuid(),
    starts_at: z.iso.datetime(),
    ends_at: z.iso.datetime(),
  })
  .refine(
    (s) =>
      Date.parse(s.ends_at) > Date.parse(s.starts_at) &&
      Date.parse(s.ends_at) - Date.parse(s.starts_at) <= 86400000,
    "A shift must end after its start and last no more than 24 hours.",
  );
const eastern = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** Reject nonexistent/ambiguous DST wall times rather than guessing a payroll time. */
export function easternInstant(local: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local))
    throw Error("Choose a valid Eastern date and time.");
  const wall = Date.parse(`${local}:00Z`);
  const matches = [4, 5]
    .map((h) => new Date(wall + h * 3600000))
    .filter((d) => !isNaN(+d) && eastern.format(d).replace(" ", "T") === local);
  if (matches.length !== 1)
    throw Error(
      "This Eastern time is ambiguous or does not exist due to daylight saving. Choose another time.",
    );
  return matches[0].toISOString();
}
export function shiftTimes(
  date: string,
  preset: string,
  start: string,
  end: string,
) {
  const slots: Record<string, [string, string]> = {
    morning: ["07:00", "15:00"],
    afternoon: ["15:00", "23:00"],
    night: ["23:00", "07:00"],
  };
  const [a, b] = slots[preset] ?? [start, end];
  const next =
    b <= a
      ? new Date(Date.parse(`${date}T12:00:00Z`) + 86400000)
          .toISOString()
          .slice(0, 10)
      : date;
  return {
    starts_at: easternInstant(`${date}T${a}`),
    ends_at: easternInstant(`${next}T${b}`),
  };
}
