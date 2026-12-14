"use client";
import Link from "next/link";
import Form from "next/form";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import { useDialogMotion } from "./interaction/controls";
import { ShellEntrance } from "./studio/motion/primitives";
import {
  Menu,
  Search,
  X,
  Inbox,
  Sparkles,
  Mail,
  Clapperboard,
  Building2,
} from "lucide-react";
import { APP_VERSION } from "@/lib/version";
import type { NavigationConfig } from "@/lib/workspace/blueprint";
import type { StudioWorkflow } from "@/lib/studio/contracts";
import type { WorkspaceKind } from "@/lib/creator/fields";
import { navigationForWorkspace } from "@/lib/workspace-navigation";
import { Brand } from "./brand";
import { cn } from "@/lib/utils";
import { NavigationPending } from "./navigation-pending";

type Counts = { playbook?: string; replies?: number; booked?: number };
export function WorkspaceSearch({
  workflow,
  close,
}: {
  workflow: StudioWorkflow;
  close?: () => void;
}) {
  const searchId = useId();
  return (
    <Form
      action={
        workflow === "company" ? "/dashboard/company" : "/dashboard/leads"
      }
      onSubmit={() => close?.()}
      className="workspace-search flex min-w-0 items-center rounded-lg border border-border bg-background px-2.5 focus-within:border-primary/60"
    >
      <label htmlFor={searchId} className="sr-only">
        {workflow === "company" ? "Search team" : "Search businesses"}
      </label>
      <input
        id={searchId}
        name="q"
        type="search"
        placeholder={
          workflow === "company" ? "Find a team member…" : "Find a business…"
        }
        maxLength={160}
        className="h-10 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-xs"
      />
      <button
        type="submit"
        aria-label={
          workflow === "company" ? "Run team search" : "Run business search"
        }
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded p-1 text-muted-foreground hover:text-primary"
      >
        <Search className="size-4" />
      </button>
    </Form>
  );
}
function SidebarContents({
  counts,
  organization,
  close,
  kind,
  creatorOwner,
  workflow,
  navigation,
}: {
  counts: Counts;
  organization: string;
  close?: () => void;
  kind: WorkspaceKind;
  creatorOwner: boolean;
  workflow: StudioWorkflow;
  navigation?: NavigationConfig;
}) {
  const path = usePathname();
  const query = useSearchParams();
  const groups = navigationForWorkspace(
    kind,
    creatorOwner,
    workflow,
    navigation,
  ).map((g) => ({ ...g, items: [...g.items] }));
  if (creatorOwner && workflow === "agency") {
    const tools = groups.flatMap((g) => g.items);
    const main = tools.filter((t) =>
      ["/dashboard/workflows", "/dashboard/playbook"].includes(t.href),
    );
    main.push({
      href: "/dashboard/replies",
      label: "Replies & Warm Leads",
      icon: Inbox,
    });
    if (!navigation) {
      main.push(
        ...tools.filter((t) => t.href === "/dashboard/leads"),
        {
          href: "/dashboard/workflows?flow=drafts",
          label: "Drafts",
          icon: Mail,
        },
        {
          href: "/dashboard/workflows?flow=studio",
          label: "Content",
          icon: Clapperboard,
        },
        {
          href: "/dashboard/workflows?flow=review",
          label: "Growth",
          icon: Sparkles,
        },
        {
          href: "/dashboard/workflows#services",
          label: "Company & Services",
          icon: Building2,
        },
      );
    }
    for (const g of groups) g.items = g.items.filter((t) => !main.includes(t));
    groups.unshift({ title: "Quick access", items: main });
  }
  const groupId = useId();
  const reduce = useReducedMotion();
  return (
    <>
      <div className="flex items-start justify-between gap-2 px-5 pb-5 pt-6">
        <div>
          <Brand />
          <p className="ml-[46px] mt-1 text-[9px] tracking-[.15em] text-muted-foreground">
            iRRELEVANT CO.
          </p>
        </div>
        {close && (
          <button
            type="button"
            onClick={close}
            aria-label="Close workspace navigation"
            className="-mr-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      {close && <WorkspaceSearch workflow={workflow} close={close} />}
      <LayoutGroup id={groupId}>
        <nav
          aria-label="Workspace navigation"
          className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 pb-5"
        >
          {groups.map((group) => {
            const links = (
              <div className="space-y-1">
                {group.items.map(({ href, label, icon: Icon }) => {
                  const active = href.startsWith("/dashboard/workflows")
                    ? path === "/dashboard/workflows" &&
                      (href.split("?")[1] ??
                        (href.includes("#") ? "services" : "")) ===
                        (query.has("flow")
                          ? "flow=" + query.get("flow")
                          : query.has("memory")
                            ? "memory=1"
                            : "")
                    : href.includes("?kind=")
                      ? path === "/dashboard/operations" &&
                        query.get("kind") === href.split("?kind=")[1]
                      : href.endsWith("#schedule")
                        ? false
                        : href === "/dashboard"
                          ? path === href
                          : path === href.split("#")[0] ||
                            path.startsWith(`${href}/`);
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-label={label}
                      aria-current={
                        active
                          ? href.includes("#")
                            ? "location"
                            : "page"
                          : undefined
                      }
                      onNavigate={() => {
                        // Keep the pending destination visible until the router commits.
                        // Anchor and query changes don't trigger the pathname effect.
                        if (href.split(/[?#]/)[0] === path) close?.();
                      }}
                      className={cn(
                        "workspace-nav-link flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2.5 text-[13px] transition-colors duration-150 md:min-h-9 md:py-2",
                        active
                          ? "border-transparent text-primary"
                          : "border-transparent text-foreground/85 hover:border-border hover:bg-secondary",
                      )}
                    >
                      {active && (
                        <motion.span
                          aria-hidden="true"
                          className="studio-active-pill"
                          layoutId="active-sidebar-pill"
                          transition={
                            reduce
                              ? { duration: 0 }
                              : {
                                  duration: 0.2,
                                  ease: [0.22, 1, 0.36, 1],
                                }
                          }
                        />
                      )}
                      <Icon className="size-5 shrink-0" strokeWidth={1.6} />
                      <span className="nav-caption">
                        {label}
                        {href === "/dashboard/playbook" && counts.playbook && (
                          <small>{counts.playbook}</small>
                        )}
                        {href === "/dashboard/replies" &&
                          counts.replies !== undefined && (
                            <small>
                              {counts.replies} to review
                              {counts.booked !== undefined &&
                                " · " + counts.booked + " booked"}
                            </small>
                          )}
                      </span>
                      <NavigationPending label={label} />
                    </Link>
                  );
                })}
              </div>
            );
            const activeGroup = group.items.some(
              (item) =>
                path === item.href.split("#")[0] ||
                path.startsWith(item.href.split("#")[0] + "/"),
            );
            return ["Automation", "Workspace tools"].includes(group.title) ? (
              <details
                key={`${path}:${group.title}`}
                data-nav-group={group.title}
                open={activeGroup}
                className="workspace-sidebar-group"
              >
                <summary className="eyebrow mb-2 flex min-h-11 items-center justify-between px-3 text-muted-foreground">
                  {group.title}
                </summary>
                {links}
              </details>
            ) : (
              <div key={group.title}>
                <p className="eyebrow mb-2 px-3 text-muted-foreground">
                  {group.title}
                </p>
                {links}
              </div>
            );
          })}
        </nav>
      </LayoutGroup>
      {creatorOwner && (
        <Link
          href="/dashboard/workspace#customize"
          onNavigate={() => close?.()}
          className="mx-4 mb-3 inline-flex min-h-11 items-center text-xs text-primary underline"
        >
          Customize this workspace
        </Link>
      )}
      <div className="shrink-0 border-t border-border p-4">
        <div className="rounded-lg border border-border bg-card/50 px-3 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-primary"
            />
            Private workspace
          </p>
          <div className="mt-1 flex min-w-0 items-center justify-between gap-2 pl-3.5">
            <p
              title={organization}
              className="min-w-0 truncate text-[11px] text-muted-foreground"
            >
              {organization}
            </p>
            <span className="shrink-0 text-[9px] text-muted-foreground">
              v{APP_VERSION}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

export function Sidebar({
  counts,
  organization,
  kind = "business",
  creatorOwner = false,
  workflow = "agency",
  navigation,
}: {
  counts: Counts;
  organization: string;
  kind?: WorkspaceKind;
  creatorOwner?: boolean;
  workflow?: StudioWorkflow;
  navigation?: NavigationConfig;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const dialog = useDialogMotion(open, "left");
  const openedPath = useRef<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = () => setOpen(false);
  useEffect(() => {
    if (open && dialog.current?.open)
      dialog.current
        .querySelector<HTMLButtonElement>(
          '[aria-label="Close workspace navigation"]',
        )
        ?.focus({ preventScroll: true });
  }, [open, dialog]);
  useEffect(() => {
    // A freshly hydrated page may receive a replayed menu click before effects.
    // Only close a drawer opened for a different route, never that first click.
    if (
      open &&
      dialog.current?.open &&
      openedPath.current !== window.location.pathname
    )
      dialog.current.close();
  }, [path, open, dialog]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const resize = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", resize);
    return () => desktop.removeEventListener("change", resize);
  }, [dialog]);
  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);
  return (
    <>
      <aside
        onClickCapture={(event) => {
          if ((event.target as Element).closest("a")) {
            event.currentTarget.dataset.dismissed = "true";
            if (document.activeElement instanceof HTMLElement)
              document.activeElement.blur();
          }
        }}
        onPointerLeave={(event) => {
          delete event.currentTarget.dataset.dismissed;
        }}
        onFocusCapture={(event) => {
          delete event.currentTarget.dataset.dismissed;
        }}
        aria-label="Workspace sidebar"
        className="workspace-sidebar surface-glass fixed hidden md:flex"
      >
        <ShellEntrance
          part="rail"
          className="nav-inner flex h-full min-h-0 flex-col"
        >
          <SidebarContents
            counts={counts}
            organization={organization}
            kind={kind}
            creatorOwner={creatorOwner}
            workflow={workflow}
            navigation={navigation}
          />
        </ShellEntrance>
      </aside>
      <button
        ref={trigger}
        type="button"
        aria-label="Open workspace navigation"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        className="shrink-0 rounded-lg border border-border p-2.5 hover:bg-secondary md:hidden"
        onClick={() => {
          openedPath.current = window.location.pathname;
          setOpen(true);
        }}
      >
        <Menu className="size-4" />
      </button>
      <dialog
        id={id}
        ref={dialog}
        aria-label="Workspace menu"
        className="workspace-drawer surface-glass"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="nav-inner flex h-full min-h-0 flex-col">
          <SidebarContents
            counts={counts}
            organization={organization}
            close={close}
            kind={kind}
            creatorOwner={creatorOwner}
            workflow={workflow}
            navigation={navigation}
          />
        </div>
      </dialog>
    </>
  );
}
