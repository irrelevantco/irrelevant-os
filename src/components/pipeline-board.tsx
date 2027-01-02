"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ArrowUpRight } from "lucide-react";
import { type PipelineStatus } from "@/lib/domain";
import {
  STAGE_PAGE_SIZE,
  pipelinePageSchema,
  type PipelinePage,
} from "@/lib/pipeline";
import { money } from "@/lib/utils";
import { Button } from "./ui/button";
import { useSwipe } from "./interaction/sequence";
import { Bumper } from "./interaction/bumper";
import { Input } from "./ui/input";
import { LeadItem, LeadMenuButton } from "./lead-actions";

// The first page is server-rendered before the pagination handlers are attached.
const subscribe = () => () => {};

export function PipelineBoard({
  initial,
  tools,
  canDelete,
}: {
  initial: PipelinePage;
  tools: React.ReactNode;
  canDelete: boolean;
}) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [query, setQuery] = useState(initial.query);
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      initial.groups.findIndex((g) => g.count),
    ),
  );
  const [direction, setDirection] = useState(1);
  function choose(i: number) {
    setDirection(i < index ? -1 : 1);
    setIndex(i);
  }
  const pending = useRef<AbortController | null>(null);
  const searched = useRef(initial.query);
  const load = useCallback(async (search: string, stage?: string, page = 1) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        query: search,
        page: String(page),
        ...(stage ? { stage } : {}),
      });
      const response = await fetch(`/api/pipeline?${params}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const next = pipelinePageSchema.parse(await response.json());
      if (controller.signal.aborted) return;
      if (!stage)
        setIndex(
          Math.max(
            0,
            next.groups.findIndex((g) => g.count),
          ),
        );
      setData((old) =>
        stage && old.query === next.query
          ? {
              ...next,
              groups: old.groups.map((g) =>
                g.status === stage
                  ? next.groups.find((n) => n.status === stage)!
                  : g,
              ),
            }
          : next,
      );
    } catch {
      if (!controller.signal.aborted)
        setError(
          "Pipeline refresh failed. The displayed leads are retained; try again.",
        );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (query === searched.current) return;
    const timer = setTimeout(() => {
      searched.current = query;
      void load(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, load]);
  useEffect(() => () => pending.current?.abort(), []);
  const groups = data.groups;
  const group = groups[index];
  const scrolls = useRef(new Map<string, number>());
  const key = JSON.stringify([group.status, group.page, data.query]);
  const swipe = useSwipe((d) => {
    if (groups[index + d]) choose(index + d);
  });
  return (
    <div role="region" aria-label="Pipeline board" className="ir-board">
      <div className="ir-board-tools">
        <Input
          id="pipeline-search"
          type="search"
          aria-label="Search pipeline"
          placeholder="Search all stages…"
          maxLength={160}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {tools}
      </div>
      <div className="ir-stage-frame" {...swipe}>
        <Bumper
          options={groups.map((g) => g.status + " (" + g.count + ")")}
          index={index}
          label="Choose stage"
          onChange={choose}
        />
        <p role="status" className="ir-stage-status">
          {loading
            ? "Refreshing pipeline…"
            : index +
              1 +
              " of " +
              groups.length +
              " stages · " +
              data.total +
              (data.query ? " matches" : " active leads") +
              " · " +
              STAGE_PAGE_SIZE +
              " cards per stage page"}
        </p>
        {error && (
          <p role="alert">
            {error} <button onClick={() => void load(query)}>Retry</button>
          </p>
        )}
        <div
          className="ir-stage-window edge-scroll"
          key={key}
          ref={(el) => {
            if (el) el.scrollTop = scrolls.current.get(key) ?? 0;
          }}
          onScroll={(e) => scrolls.current.set(key, e.currentTarget.scrollTop)}
          data-direction={direction}
          tabIndex={0}
          aria-label={group.status + " leads"}
        >
          <Stage
            status={group.status}
            group={group}
            loading={!hydrated || loading || query !== data.query}
            onPage={(page) => void load(data.query, group.status, page)}
            canDelete={canDelete}
            searching={!!data.query}
          />
        </div>
      </div>
    </div>
  );
}

function Stage({
  status,
  group,
  loading,
  onPage,
  canDelete,
  searching,
}: {
  status: PipelineStatus;
  group: PipelinePage["groups"][number];
  loading: boolean;
  onPage: (page: number) => void;
  canDelete: boolean;
  searching: boolean;
}) {
  const leads = group.leads,
    total = group.count;
  const current = {
    items: leads,
    page: group.page,
    pages: group.pages,
    start: (group.page - 1) * STAGE_PAGE_SIZE,
  };
  return (
    <section>
      <h2 className="sr-only">{status}</h2>
      <div>
        {leads.length ? (
          <>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {current.items.map((lead) => (
                <LeadItem
                  key={lead.id}
                  lead={{
                    id: lead.id,
                    name: lead.business.name,
                    updatedAt: lead.updated_at,
                  }}
                  canDelete={canDelete}
                  returnTo="/dashboard/pipeline"
                  className="min-w-0 rounded-md border border-border bg-background p-4 hover:border-primary/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/dashboard/leads/${lead.id}`}
                      className="flex min-w-0 flex-1 items-start gap-2 hover:text-primary"
                    >
                      <h3 className="min-w-0 flex-1 break-words text-sm font-medium">
                        {lead.business.name}
                      </h3>
                      <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    </Link>
                    <LeadMenuButton />
                  </div>
                  <Link href={`/dashboard/leads/${lead.id}`} className="block">
                    <p className="mt-2 break-words text-xs text-muted-foreground">
                      {lead.business.industry}
                    </p>
                    <p className="mt-1 break-words text-[11px] text-muted-foreground">
                      {lead.business.location}
                    </p>
                    <div className="mt-5 flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-[11px]">
                      <span className="text-primary">
                        {lead.estimated_value_cents === null
                          ? "Value not set"
                          : money(lead.estimated_value_cents)}
                      </span>
                      <span className="text-muted-foreground">
                        {lead.next_follow_up ?? "No follow-up"}
                      </span>
                    </div>
                  </Link>
                </LeadItem>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
              <p>
                Showing {current.start + 1}–
                {current.start + current.items.length} of {total}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading || current.page === 1}
                  aria-label={`Previous ${status} leads`}
                  onClick={() => onPage(current.page - 1)}
                >
                  ← Previous
                </Button>
                <span className="tabular-nums">
                  {current.page} / {current.pages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading || current.page === current.pages}
                  aria-label={`Next ${status} leads`}
                  onClick={() => onPage(current.page + 1)}
                >
                  Next →
                </Button>
              </div>
            </div>
          </>
        ) : (
          <p className="py-5 text-center text-xs text-muted-foreground">
            {searching
              ? "No matching leads in this stage."
              : "No leads here yet. Choose another stage or add a business."}
          </p>
        )}
      </div>
    </section>
  );
}
