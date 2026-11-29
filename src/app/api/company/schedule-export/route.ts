import { requireContext } from "@/lib/context";
// Prefix spreadsheet formulas in every text field, including imported employee names.
const cell = (s: string) =>
  `"${(/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""')}"`;
export async function GET() {
  const { db, organization, role } = await requireContext();
  if (role !== "owner")
    return new Response("Owner access required", { status: 403 });
  const [s, e] = await Promise.all([
    db
      .from("company_shifts")
      .select("*")
      .eq("organization_id", organization.id)
      .order("starts_at")
      .limit(10000),
    db
      .from("company_employees")
      .select("*")
      .eq("organization_id", organization.id)
      .limit(10000),
  ]);
  if (s.error || e.error)
    return new Response("Schedule export unavailable", { status: 503 });
  if (s.data.length === 10000 || e.data.length === 10000)
    return new Response(
      "Export exceeds the supported size. Contact support before exporting.",
      { status: 413 },
    );
  const names = new Map(e.data.map((p) => [p.id, p]));
  const rows = s.data.map((p) => [
    names.get(p.employee_id)?.employee_code ?? "",
    names.get(p.employee_id)?.name ?? "",
    p.starts_at,
    p.ends_at,
    p.status,
    "planned_only",
  ]);
  return new Response(
    "\ufeff" +
      [
        [
          "employee_code",
          "name",
          "planned_start_utc",
          "planned_end_utc",
          "status",
          "record_type",
        ],
        ...rows,
      ]
        .map((row) => row.map(cell).join(","))
        .join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=planned-schedule.csv",
        "Cache-Control": "private, no-store",
      },
    },
  );
}
