"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import {
  PanelLeft,
  X,
  PinOff,
  Pin,
  Building2,
  Activity,
  Trash2,
  Cpu,
  Send,
  HandCoins,
  Phone,
  Map,
  Folder,
  Cable,
  Monitor,
  FileInput,
  Video,
  Megaphone,
  Briefcase,
  ArrowLeftRight,
  Bell,
  Wallet,
  Factory,
  Contact,
  Handshake,
  ListChecks,
  Shield,
  Inbox,
  SlidersHorizontal,
  PanelsTopLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  railVisible,
  availability,
  sections,
  type View,
} from "@/lib/neon/navigation";

import { APP_VERSION } from "@/lib/version";
import { PRESETS } from "@/lib/workspace/blueprint";
import { Sequence } from "@/components/interaction/sequence";
import { groups } from "@/lib/neon/navigation";
import {
  BookOpen,
  Route,
  Mail,
  LayoutDashboard,
  Users,
  Columns3,
  CalendarDays,
  TrendingUp,
  ClipboardList,
  Search,
  WandSparkles,
  Clapperboard,
  Settings,
  Grid2X2,
  ChevronDown,
  Plus,
  Sparkles,
} from "lucide-react";
import type { readWorkspace } from "@/lib/neon/workspace";
type Data = NonNullable<Awaited<ReturnType<typeof readWorkspace>>>;
type Save = (data: FormData) => Promise<void>;
const icons: Partial<Record<View, typeof Grid2X2>> = {
  playbook: BookOpen,
  workflows: Route,
  replies: Mail,
  command: LayoutDashboard,
  leads: Users,
  pipeline: Columns3,
  schedule: CalendarDays,
  grow: TrendingUp,
  audits: ClipboardList,
  research: Search,
  agents: WandSparkles,
  studio: Clapperboard,
  settings: Settings,
  company: Building2,
  activity: Activity,
  trash: Trash2,
  engine: Cpu,
  outreach: Send,
  offer: HandCoins,
  prep: Phone,
  maps: Map,
  files: Folder,
  connections: Cable,
  worker: Monitor,
  imports: FileInput,
  creator: Video,
  demand: Megaphone,
  operations: Briefcase,
  converter: ArrowLeftRight,
  notifications: Bell,
  payroll: Wallet,
  production: Factory,
  applicants: Contact,
  clients: Handshake,
  jobs: ListChecks,
  operator: Shield,
  roadmap: Map,
  requests: Inbox,
  onboarding: SlidersHorizontal,
  workspace: PanelsTopLeft,
};

export function Rail({
  current,
  org,
  counts,
}: {
  current: View;
  org: Data["org"];
  counts: Data["counts"];
}) {
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const expanded = pinned || hover || focused;
  const opener = useRef<HTMLButtonElement>(null);
  const pin = useRef<HTMLButtonElement>(null);
  function collapse() {
    pin.current?.focus({ preventScroll: true });
    setPinned(false);
    setHover(false);
    setFocused(false);
  }
  const drawer = useRef<HTMLDialogElement>(null);
  const owner = org.role === "owner";
  const hints: Partial<Record<View, string>> = {
    playbook: counts.due + " due · " + counts.calls + " calls",
    replies: counts.review + " to review · " + counts.booked + " booked",
    leads: counts.total.toLocaleString("en-US") + " businesses",
  };
  function contents(mobile = false) {
    return (
      <>
        <div className="rail-head">
          <strong>iRRELEVANT CO.</strong>
          {!mobile && (
            <button
              ref={pin}
              className="rail-pin"
              title={pinned ? "Unpin menu" : "Pin menu open"}
              aria-label="Pin workspace navigation"
              aria-pressed={pinned}
              aria-expanded={expanded}
              aria-controls="desktop-rail-links"
              onClick={() => (pinned ? collapse() : setPinned(true))}
            >
              {pinned ? <PinOff size={19} /> : <Pin size={19} />}
            </button>
          )}
          {mobile && (
            <button
              className="lg:hidden grid place-items-center size-11"
              aria-label="Close menu"
              onClick={() => drawer.current?.close()}
            >
              <X />
            </button>
          )}
        </div>
        <nav
          id={mobile ? undefined : "desktop-rail-links"}
          aria-label="Workspace"
          className="rail-links"
        >
          {groups.map(([name, items]) => {
            const allowed = items.filter((v) =>
              railVisible(v, owner, org.operator),
            );
            return allowed.length ? (
              <section key={name}>
                <h2>{name}</h2>
                {allowed.map((v) => {
                  const Icon = icons[v] ?? Grid2X2;
                  const hint = hints[v] || availability(v);
                  return (
                    <Link
                      key={v}
                      aria-label={sections[v]}
                      title={hint ? sections[v] + " · " + hint : sections[v]}
                      prefetch={false}
                      href={"/portal?view=" + v}
                      aria-current={current === v ? "page" : undefined}
                      onClick={() => {
                        if (mobile) drawer.current?.close();
                        else if (!pinned) setFocused(false);
                      }}
                    >
                      <Icon size={18} aria-hidden />
                      <span>
                        {sections[v]}
                        {hint && <small>{hint}</small>}
                      </span>
                    </Link>
                  );
                })}
              </section>
            ) : null;
          })}
        </nav>
        <footer>
          <Link
            aria-label="Customize this workspace"
            title="Customize this workspace"
            href="/portal?view=workspace"
            onClick={() => drawer.current?.close()}
          >
            <SlidersHorizontal size={18} />
            <span>Customize workspace</span>
          </Link>
          <p>Private workspace · v{APP_VERSION}</p>
        </footer>
      </>
    );
  }
  return (
    <>
      <aside
        aria-label="Workspace navigation"
        className={"portal-rail " + (expanded ? "rail-open" : "rail-closed")}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocusCapture={(e) => {
          if (e.target.matches(":focus-visible")) setFocused(true);
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") collapse();
          if (e.key === "ArrowRight") {
            e.preventDefault();
            setFocused(true);
          }
        }}
      >
        {contents()}
      </aside>
      <Button
        className="portal-menu lg:hidden rounded-full"
        aria-label="Menu"
        ref={opener}
        aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}
      >
        <PanelLeft />
        <span>Menu</span>
      </Button>
      <dialog
        ref={drawer}
        onClose={() => opener.current?.focus({ preventScroll: true })}
        aria-label="Workspace menu"
        className="portal-drawer"
      >
        <div className="portal-rail">{contents(true)}</div>
      </dialog>
    </>
  );
}

export function WorkspacePicker({
  org,
  save,
}: {
  org: Data["org"];
  save: Save;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="workspace-picker"
        ref={opener}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <span>
          {org.name}
          <small>
            Private ·{" "}
            {org.preset ? PRESETS[org.preset].label : "Choose business type"}
          </small>
        </span>
        <ChevronDown size={18} />
      </button>
      <dialog
        data-card-scroll
        className="portal-modal"
        aria-label="Customize this workspace"
        ref={dialog}
      >
        <div className="flex justify-between items-center">
          <strong className="wrap-anywhere">{org.name}</strong>
          <Button
            variant="outline"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </Button>
        </div>
        <p>
          {org.operator ? "Founder account" : org.role} · Only this workspace is
          linked to your invitation.
        </p>
        {org.role === "owner" && (
          <form action={save} onSubmit={() => dialog.current?.close()}>
            <input type="hidden" name="op" value="preset" />
            <input type="hidden" name="revision" value={org.revision} />
            <Sequence questions>
              <fieldset>
                <legend>What kind of business is this?</legend>
                {Object.entries(PRESETS).map(([value, item]) => (
                  <label
                    key={value}
                    className="flex gap-3 min-h-11 items-center cursor-pointer"
                  >
                    <input
                      name="preset"
                      type="radio"
                      defaultChecked={value === org.preset}
                      value={value}
                      required
                    />
                    {item.label}
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>How many people are on your team?</legend>
                {["solo", "2-10", "11-50", "51+"].map((size) => (
                  <label
                    key={size}
                    className="flex gap-3 min-h-11 items-center cursor-pointer"
                  >
                    <input
                      name="team"
                      type="radio"
                      defaultChecked={size === org.team}
                      value={size}
                      required
                    />
                    {size === "solo" ? "Just me" : size}
                  </label>
                ))}
                <Button>Save workspace</Button>
              </fieldset>
            </Sequence>
          </form>
        )}
      </dialog>
    </>
  );
}
export function AddFirstBusiness() {
  return (
    <Button
      type="button"
      onClick={() => document.getElementById("new-business")?.click()}
    >
      Add a business
    </Button>
  );
}
export function NewBusiness({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        id="new-business"
        aria-label="New business"
        className="rounded-full"
        ref={opener}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Plus />
        New<span className="hidden sm:inline">business</span>
      </Button>
      <dialog
        ref={dialog}
        data-card-scroll
        className="portal-modal"
        aria-label="New business"
        onSubmit={() => dialog.current?.close()}
      >
        <div className="flex justify-between items-center">
          <strong>New business</strong>
          <Button
            variant="outline"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </Button>
        </div>
        {children}
      </dialog>
    </>
  );
}
export function Agent() {
  const [open, setOpen] = useState(false);
  return (
    <div className="portal-agent">
      {open && (
        <div
          role="status"
          className="mb-2 max-w-64 rounded-3xl border p-5 bg-[#151a16]"
        >
          iR Agent isn’t connected to this workspace yet. You can still review
          follow-ups in Playbook.
        </div>
      )}
      <Button
        className="rounded-full shadow-lg"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Sparkles />
        Ask iR Agent
      </Button>
    </div>
  );
}
export function DeleteLead({
  id,
  name,
  revision,
  action,
}: {
  id: string;
  name: string;
  revision: string;
  action: (form: FormData) => Promise<void>;
}) {
  const confirm = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="text-red-200"
        onClick={() => confirm.current?.showModal()}
      >
        Delete lead
      </Button>
      <dialog
        ref={confirm}
        aria-label={"Delete " + name + "?"}
        className="fixed m-auto max-w-[min(28rem,90vw)] rounded-3xl bg-[#161c17] p-6 text-white backdrop:bg-black/75"
      >
        <h3 className="text-2xl wrap-anywhere">Move {name} to Trash?</h3>
        <p className="my-4">
          Drafts, follow-ups and conversation history stay with the lead. Queued
          emails and pending preparation are cancelled. Restoring the lead won’t
          restart them.
        </p>
        <form
          action={action}
          className="flex flex-wrap gap-3"
          onSubmit={() => confirm.current?.close()}
        >
          <input type="hidden" name="op" value="trash" />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="revision" value={revision} />
          <input type="hidden" name="business" value={name} />
          <Button
            type="button"
            autoFocus
            variant="outline"
            onClick={() => confirm.current?.close()}
          >
            Cancel
          </Button>
          <Button
            name="confirmed"
            value="yes"
            className="bg-red-200 text-black hover:bg-red-300"
          >
            Move to Trash
          </Button>
        </form>
      </dialog>
    </>
  );
}
