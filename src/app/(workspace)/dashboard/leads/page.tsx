import { workspaceBlueprint } from "@/lib/workspace/data";
import { PlaybookWorkspace } from "@/components/playbook/workspace";
import { requireContext } from "@/lib/context";
import { playbookState } from "@/lib/playbook/server";
import "../playbook/playbook.css";
import Link from "next/link";
import { Columns3, Plus, Search, Trash2 } from "lucide-react";
import { getLeads } from "@/lib/data";
import { STATUSES } from "@/lib/domain";
import { PageHeading } from "@/components/page-heading";
import { LeadsTable } from "@/components/leads-table";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
export const metadata = { title: "Leads" };
export default async function Leads({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    status?: string;
    page?: string;
    due?: string;
    removed?: string;
    industry?: string;
    location?: string;
  }>;
}) {
  const p = await searchParams;
  const { blueprint } = await workspaceBlueprint();
  if (
    blueprint?.navigation.generated &&
    (Object.keys(p).length === 0 || p.tab === "drafts" || p.tab === "calls")
  ) {
    const context = await requireContext();
    return (
      <>
        <Link
          href="/dashboard/leads?tab=list"
          className="inline-flex items-center min-h-12 text-primary underline"
        >
          All lead records ↗
        </Link>
        <PlaybookWorkspace
          key={context.organization.id}
          initial={await playbookState(context)}
        />
      </>
    );
  }
  const page = Math.max(
    1,
    Math.min(100000, Number.parseInt(p.page || "1") || 1),
  );
  const q = (p.q || "").slice(0, 160);
  const status = STATUSES.includes(p.status as (typeof STATUSES)[number])
    ? p.status!
    : "";
  const due = p.due === "1";
  const industry = (p.industry || "").slice(0, 80),
    location = (p.location || "").slice(0, 80);
  const filtered = Boolean(q || status || due || industry || location);
  const { leads, count, canDelete } = await getLeads({
    search: q,
    status,
    page,
    due,
    industry,
    location,
  });
  const pageLink = (n: number) =>
    `/dashboard/leads?${new URLSearchParams({ q, status, industry, location, page: String(n), ...(due ? { due: "1" } : {}) })}`;
  return (
    <>
      <PageHeading
        eyebrow="Acquisition / Relationships"
        title="Leads"
        description="Review contacts and track each opportunity."
        action={
          <div className="flex flex-wrap gap-2">
            {blueprint?.navigation.generated && (
              <Link
                href="/dashboard/leads?tab=drafts"
                className="min-h-11 inline-flex items-center underline"
              >
                Drafts and calls
              </Link>
            )}
            {canDelete && (
              <Button asChild variant="outline">
                <Link href="/dashboard/leads/trash">
                  <Trash2 />
                  Trash
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="/dashboard/pipeline">
                <Columns3 />
                Board
              </Link>
            </Button>
            <Button asChild>
              <Link href="/dashboard/leads/new">
                <Plus />
                Add business
              </Link>
            </Button>
          </div>
        }
      />
      {p.removed === "1" && (
        <p role="status" className="mb-5 text-sm text-primary">
          Lead moved to Trash. Queued work was cancelled.{" "}
          <Link href="/dashboard/leads/trash" className="underline">
            View Trash
          </Link>
        </p>
      )}
      <Card>
        <details open={filtered}>
          <summary className="cursor-pointer p-3 text-sm">
            Search and filter · {count} businesses · 25 per page
          </summary>
          <form className="flex flex-wrap items-end gap-3 border-b border-border p-4">
            <label className="text-base">
              Industry
              <Input
                name="industry"
                defaultValue={industry}
                maxLength={80}
                className="min-h-12 text-base"
              />
            </label>
            <label className="text-base">
              Area
              <Input
                name="location"
                defaultValue={location}
                maxLength={80}
                className="min-h-12 text-base"
              />
            </label>
            <div className="min-w-44 flex-1">
              <label htmlFor="lead-search" className="sr-only">
                Business name
              </label>
              <Input
                id="lead-search"
                name="q"
                defaultValue={q}
                placeholder="Search by business name…"
                maxLength={160}
              />
            </div>
            <div className="w-48">
              <label htmlFor="status-filter" className="sr-only">
                Pipeline status
              </label>
              <Select id="status-filter" name="status" defaultValue={status}>
                <option value="">All stages</option>
                {STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </div>
            <label className="flex h-11 items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                name="due"
                value="1"
                defaultChecked={due}
                className="accent-primary"
              />
              Follow-ups due
            </label>
            <Button type="submit" variant="outline">
              <Search />
              Filter
            </Button>
            {filtered && (
              <Link
                className="py-3 text-xs text-muted-foreground underline"
                href="/dashboard/leads"
              >
                Clear
              </Link>
            )}
          </form>
        </details>
        <LeadsTable leads={leads} canDelete={canDelete} filtered={filtered} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 text-xs text-muted-foreground">
          <span>
            {count
              ? `${(page - 1) * 25 + 1}–${Math.min(page * 25, count)} of ${count}`
              : "0"}{" "}
            businesses{q || status || due ? " match" : ""}
          </span>
          <div className="flex items-center gap-4">
            {page > 1 && (
              <Link href={pageLink(page - 1)} className="hover:text-primary">
                ← Previous
              </Link>
            )}
            <span>
              Page {page} of {Math.max(1, Math.ceil(count / 25))}
            </span>
            {page * 25 < count && (
              <Link href={pageLink(page + 1)} className="hover:text-primary">
                Next →
              </Link>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}
