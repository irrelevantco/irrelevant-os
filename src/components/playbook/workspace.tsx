"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStudioNotice } from "@/components/studio/motion/provider";
import { WorkerStatus } from "@/components/models/worker-status";
import {
  cleanLegacyDraft,
  resolvedText,
  placeholderError,
} from "@/lib/acquisition/draft-validation";
import { SENDER_EMAIL } from "@/lib/acquisition/contracts";
import { Sequence, Arrows, useSwipe } from "../interaction/sequence";
import { Bumper } from "../interaction/bumper";
import { Recap } from "@/components/workspace/recap";
import { IrTransitionLoader } from "@/components/ui/IrTransitionLoader";
import { useReducedMotion } from "@/components/interaction/preferences";
import { directiveRequest } from "@/components/agent/directive-panel";
import {
  newYorkDay,
  cardProgress,
  telephoneHref,
  type PlaybookCard,
  type PlaybookCall,
  type PlaybookState,
  OUTCOMES,
} from "@/lib/playbook/contracts";
import { messageBody } from "@/lib/acquisition/contracts";
import type { ActionState } from "@/lib/domain";
async function post(value: unknown) {
  const response = await fetch("/api/playbook", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "The change was not saved.");
  return result;
}
export function PlaybookCallCard({
  call,
  pending,
  onCheck,
  onOutcome,
}: {
  call: PlaybookCall;
  pending: boolean;
  onCheck: (checked: boolean) => void;
  onOutcome: (outcome: (typeof OUTCOMES)[number]) => void;
}) {
  const href = telephoneHref(call.phone),
    stopped = call.outcome === "Not Interested";
  return (
    <article
      className="pb-panel pb-call"
      aria-label={`Follow-up call: ${call.name}`}
    >
      <div className="pb-call-heading">
        <h2>{call.name}</h2>
        <label className="pb-check">
          <input
            type="checkbox"
            checked={call.checked}
            disabled={pending || stopped}
            onChange={(e) => onCheck(e.target.checked)}
          />
          Handled today
        </label>
      </div>
      <p>
        Call follow-up: {call.follow_up_date || "No follow-up date scheduled"}
      </p>
      {href && !stopped && !call.checked ? (
        <a className="pb-button pb-primary pb-dial" href={href}>
          Call {call.phone}
        </a>
      ) : (
        <p>
          {stopped
            ? "Further outreach stopped."
            : call.checked
              ? "Handled today. Uncheck to work on this call again."
              : "Add a valid phone number to use tap-to-call."}{" "}
          <Link href={`/dashboard/leads/${call.lead_id}`}>Open lead</Link>
        </p>
      )}
      {call.call_script && resolvedText(call.call_script) && (
        <details>
          <summary>Call notes</summary>
          <p className="pb-pre">{call.call_script}</p>
        </details>
      )}
      {call.checked && !pending && (
        <p className="success-badge">✓ Handled today</p>
      )}
      {call.outcome && <p>Recorded: {call.outcome}</p>}
      {call.outcome === "Booked 15-Min Spotlight" && (
        <Link
          className="pb-button"
          href={`/dashboard/schedule?prospect=${call.lead_id}`}
        >
          Confirm the agreed date and time
        </Link>
      )}
      {!call.checked && (
        <>
          {" "}
          <div className="pb-outcomes">
            {OUTCOMES.map((outcome) => (
              <button
                key={outcome}
                className="pb-button"
                disabled={pending || call.checked || stopped}
                onClick={() => onOutcome(outcome)}
              >
                {outcome}
              </button>
            ))}
          </div>
          <p className="pb-help">
            Only record an outcome after the call. Not Interested stops future
            outreach. Checking Handled does not log a phone call.
          </p>
        </>
      )}
    </article>
  );
}
export function PlaybookDraftCard({
  card,
  day,
  identity,
  sender,
  setupBlock,
  index,
  total,
  locked,
  onSave,
  onSend,
  onSkip,
  onWorking,
}: {
  onWorking?: (busy: boolean) => void;
  card: PlaybookCard;
  day: string;
  identity: PlaybookState["identity"];
  sender: PlaybookState["sender"];
  setupBlock?: string;
  index: number;
  total: number;
  locked: boolean;
  onSave: (card: PlaybookCard) => Promise<PlaybookCard>;
  onSend: (card: PlaybookCard) => Promise<boolean>;
  onSkip: () => Promise<void>;
}) {
  const initialEdit = cleanLegacyDraft(card);
  const [edit, setEdit] = useState(initialEdit),
    [dirty, setDirty] = useState(card.proposal || initialEdit !== card),
    [busy, setBusy] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [message, setMessage] = useState<ActionState>({});
  const [step, setStep] = useState(0);
  function change(patch: Partial<PlaybookCard>) {
    setEdit((v) => ({ ...v, ...patch }));
    setDirty(true);
    setConfirmed(false);
    setMessage({});
  }
  async function act(action: () => Promise<void>) {
    onWorking?.(true);
    setBusy(true);
    setMessage({});
    try {
      await action();
    } catch (error) {
      setMessage({
        error:
          error instanceof Error ? error.message : "The action was not saved.",
      });
    } finally {
      onWorking?.(false);
      setBusy(false);
    }
  }
  const unresolved = ![
    edit.email_subject,
    edit.email_draft,
    edit.call_script,
  ].every(resolvedText);
  const blocked =
    setupBlock ||
    (unresolved
      ? placeholderError
      : sender.state !== "connected"
        ? "Connect Gmail before approval."
        : "");
  const verified = edit.points.every(
    (p) =>
      p.verification_status === "verified" &&
      p.source_url &&
      p.observation.trim(),
  );
  let website: string | null = null;
  try {
    const url = new URL(card.website);
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      website = url.href;
  } catch {}
  return (
    <article
      className={`pb-panel ${index > 0 ? "pb-card-enter" : ""}`}
      aria-label="Morning draft card"
    >
      <p className="pb-progress" role="status">
        {cardProgress(index, total)}
      </p>
      <h2 className="ir-card-name">{card.name}</h2>
      <Sequence
        label="Draft step"
        unit="Step"
        labels={[
          ...edit.points.map(
            (_, i) => "Evidence · " + (i + 1) + " of " + edit.points.length,
          ),
          "Write draft",
          "Delivery",
        ]}
        disabled={busy}
        onStep={(n) => {
          setStep(n);
          setConfirmed(false);
        }}
      >
        {edit.points.map((point, i) => (
          <div key={point.pillar}>
            {website && (
              <a
                href={website}
                target="_blank"
                rel="noopener noreferrer"
                className="pb-website"
              >
                Visit website <span>{website}</span>
              </a>
            )}
            <p>
              To:{" "}
              {card.email ||
                "Missing recipient email. Add a verified address on the lead."}
            </p>
            <details>
              <summary>How to check this source</summary>
              <p>
                These are suggestions until you check each source. Save your
                changes before sending.
              </p>
            </details>
            <fieldset key={point.pillar} disabled={busy}>
              <legend>
                {i + 1}. {point.pillar}
              </legend>
              <label>
                Audit point
                <textarea
                  rows={3}
                  value={point.observation}
                  maxLength={3000}
                  onChange={(e) =>
                    change({
                      points: edit.points.map((p, n) =>
                        n === i
                          ? {
                              ...p,
                              observation: e.target.value,
                              verification_status: "unverified",
                            }
                          : p,
                      ),
                    })
                  }
                />
              </label>
              <details>
                <summary>Source and recommendation</summary>
                <label>
                  Source URL
                  <input
                    type="url"
                    value={point.source_url || ""}
                    maxLength={2048}
                    onChange={(e) =>
                      change({
                        points: edit.points.map((p, n) =>
                          n === i
                            ? {
                                ...p,
                                source_url: e.target.value || null,
                                verification_status: "unverified",
                              }
                            : p,
                        ),
                      })
                    }
                  />
                </label>
                {point.source_url && (
                  <a
                    href={
                      /^https?:\/\//.test(point.source_url)
                        ? point.source_url
                        : undefined
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open source ↗
                  </a>
                )}
                <label>
                  Suggested next step
                  <textarea
                    rows={2}
                    value={point.recommendation}
                    maxLength={3000}
                    onChange={(e) =>
                      change({
                        points: edit.points.map((p, n) =>
                          n === i
                            ? { ...p, recommendation: e.target.value }
                            : p,
                        ),
                      })
                    }
                  />
                </label>
              </details>
              <label className="pb-check">
                <input
                  type="checkbox"
                  checked={point.verification_status === "verified"}
                  disabled={
                    !point.source_url ||
                    !point.observation.trim() ||
                    point.observation.startsWith("Review needed:")
                  }
                  onChange={(e) =>
                    change({
                      points: edit.points.map((p, n) =>
                        n === i
                          ? {
                              ...p,
                              verification_status: e.target.checked
                                ? "verified"
                                : "unverified",
                              confidence:
                                p.confidence === "unknown"
                                  ? "low"
                                  : p.confidence,
                              last_researched_date: e.target.checked
                                ? day
                                : p.last_researched_date,
                            }
                          : p,
                      ),
                    })
                  }
                />
                I checked this source and observation
              </label>
              {point.observation.startsWith("Review needed:") && (
                <p>
                  Replace this checklist prompt with an actual sourced
                  observation before verifying it.
                </p>
              )}
            </fieldset>
          </div>
        ))}
        <div>
          <h3>15-Min Spotlight Pitch</h3>
          <label>
            Email subject
            <input
              value={edit.email_subject}
              maxLength={160}
              disabled={busy}
              onChange={(e) => change({ email_subject: e.target.value })}
            />
          </label>
          <label>
            Email draft
            <textarea
              rows={9}
              value={edit.email_draft}
              maxLength={12000}
              disabled={busy}
              onChange={(e) => change({ email_draft: e.target.value })}
            />
          </label>
        </div>
        <div>
          <p>To: {card.email || "Missing email"}</p>
          <p>Subject: {edit.email_subject}</p>
          <p className="pb-pre">{edit.email_draft}</p>
          <div className="pb-footer-preview">
            <p>
              From: {sender.sender_email || "Connect a verified Gmail sender"}
            </p>
            <p className="pb-pre">
              {edit.email_draft.trim() &&
              identity.sender_name.trim() &&
              resolvedText(identity.sender_name) &&
              resolvedText(identity.postal_address) &&
              identity.postal_address.trim()
                ? messageBody(
                    edit.email_draft,
                    identity.sender_name,
                    identity.postal_address,
                  )
                    .slice(edit.email_draft.length)
                    .trim()
                : "Missing draft or signature. Save a draft, sender name and business postal address before approval."}
            </p>
          </div>
          <label className="pb-check">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={
                !!blocked || !card.email || dirty || busy || !verified || locked
              }
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I reviewed the saved audit, recipient, subject, full email and
            sender. I approve this one message.
          </label>
        </div>
      </Sequence>
      {dirty && (
        <p className="pb-help">
          Unsaved changes — Save Edit to replace the old draft and invalidate
          its previous approval.
        </p>
      )}
      {blocked && <p role="status">{blocked}</p>}
      {unresolved && blocked !== placeholderError && <p>{placeholderError}</p>}
      {message.error && (
        <p role="alert" className="pb-error">
          {message.error}
        </p>
      )}
      {message.success && <p role="status">{message.success}</p>}
      {locked && (
        <p role="alert">
          This card has a dispatch to review. Check Gmail and delivery history
          before doing anything else.
        </p>
      )}
      {!blocked && !dirty && !verified && (
        <p>Check each source before approval.</p>
      )}
      <div className="pb-actions">
        <button
          className="pb-button"
          title={
            !dirty
              ? "Make a change before saving."
              : unresolved
                ? "Replace all placeholders first."
                : undefined
          }
          disabled={busy || !dirty || unresolved}
          onClick={() =>
            act(async () => {
              const saved = await onSave(edit);
              setEdit(saved);
              setDirty(false);
              setConfirmed(false);
              setMessage({
                success:
                  "Saved. Review the final message, then approve it separately.",
              });
            })
          }
        >
          {busy ? "Working…" : "Save Edit"}
        </button>
        <button
          className="pb-button"
          disabled={busy}
          onClick={() => act(onSkip)}
        >
          Skip
        </button>
        <button
          className="pb-button pb-primary"
          hidden={step !== edit.points.length + 1}
          disabled={
            busy ||
            dirty ||
            !verified ||
            !confirmed ||
            !card.email ||
            !!blocked ||
            locked
          }
          onClick={() =>
            act(async () => {
              if (!(await onSend(edit)))
                setMessage({
                  error:
                    "Dispatch needs review. Check Gmail and delivery history; no automatic resend was made.",
                });
            })
          }
        >
          Approve &amp; Send in Gmail
        </button>
      </div>
      <p className="pb-help">
        One free video is prepared only after they reply and agree to the visit.
        Nothing is filmed, rendered or posted by this card.
      </p>
    </article>
  );
}
export function PlaybookWorkspace({ initial }: { initial: PlaybookState }) {
  const [online, setOnline] = useState(false);
  const toast = useStudioNotice();
  const reduce = useReducedMotion();
  const deck = useRef<HTMLElement>(null);
  const query = useSearchParams();
  const router = useRouter();
  const tab = query.get("tab") === "calls" ? "calls" : "drafts";
  const [state, setState] = useState(initial),
    [cards, setCards] = useState(initial.cards),
    [index, setIndex] = useState(0),
    [notice, setNotice] = useState(""),
    [preparing, setPreparing] = useState(false),
    [pendingCall, setPendingCall] = useState<string | null>(null),
    [locked, setLocked] = useState<Set<string>>(new Set());
  const running = useRef(false),
    mounted = useRef(true),
    deckStarted = useRef(false);
  const [working, setWorking] = useState(false);
  const cardScroll = useRef(new Map<string, number>());
  const choose = (i: number) => {
    if (working || !cards[i]) return;
    deckStarted.current = true;
    cardScroll.current.set(cards[index].lead_id, window.scrollY);
    const previousScroll = cardScroll.current.get(cards[i].lead_id);
    setIndex(i);
    if (previousScroll !== undefined)
      requestAnimationFrame(() =>
        window.scrollTo({ top: previousScroll, behavior: "instant" }),
      );
  };
  const move = (d: number) => choose(index + d);
  const swipe = useSwipe(move);
  async function refresh(page = state.call_page) {
    const response = await fetch(`/api/playbook?call_page=${page}`, {
      cache: "no-store",
    });
    if (!response.ok) throw Error("Could not refresh Playbook.");
    const data = (await response.json()) as PlaybookState;
    if (mounted.current) {
      setState(data);
      if (!deckStarted.current) setCards(data.cards);
    }
    return data;
  }
  useEffect(() => {
    mounted.current = true;
    const poll = setInterval(() => {
      if (document.visibilityState === "visible")
        void fetch("/api/integrations/google/status", { cache: "no-store" })
          .then((r) => {
            if (!r.ok) throw Error("Connection status unavailable");
            return r.json();
          })
          .then((health) => {
            if (health && mounted.current)
              setState((s) => ({
                ...s,
                sender: {
                  state: health.state,
                  sender_email: health.sender_email,
                },
              }));
          })
          .catch(() => {
            if (mounted.current)
              setState((s) => ({
                ...s,
                sender: {
                  state: "unavailable",
                  sender_email: s.sender.sender_email,
                },
              }));
          });
    }, 30000);
    return () => {
      mounted.current = false;
      running.current = false;
      clearInterval(poll);
    };
  }, []);
  async function runPreparation(queue: boolean) {
    setPreparing(true);
    running.current = true;
    setNotice("");
    try {
      let paired = false;
      if (queue) {
        const result = await post({ op: "prepare" });
        paired = result.paired === true;
        setNotice(
          `${result.queued} preparation requests queued. No email will be sent.`,
        );
      }
      if (state.local_runtime && !paired) {
        for (let n = 0; n < 25 && running.current; n++) {
          const result = await post({ op: "process" });
          if (!mounted.current) break;
          await refresh();
          if (result.failed) {
            setNotice(
              "Preparation stopped on a draft that needs review. Check Ollama, source permissions and job history, then continue queued work.",
            );
            break;
          }
          if (!result.processed) break;
        }
      } else
        setNotice(
          (previous) =>
            `${previous} Keep the paired bundled Windows app open for local Ollama. Other explicitly selected providers run from Model Connections.`,
        );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Preparation stopped.",
      );
    } finally {
      running.current = false;
      if (mounted.current) {
        setPreparing(false);
        await refresh().catch(() => {});
      }
    }
  }
  async function save(card: PlaybookCard) {
    await post({
      op: "save",
      card: {
        lead_id: card.lead_id,
        review_revision: card.review_revision,
        draft_updated_at: card.draft_updated_at,
        job_id: card.job_id,
        points: card.points,
        email_subject: card.email_subject,
        email_draft: card.email_draft,
        call_script:
          card.call_script ||
          "Ask whether a free 15-minute Spotlight visit would be useful. Agree on permission and timing before filming.",
      },
    });
    const data = await refresh();
    const saved = data.cards.find((c) => c.lead_id === card.lead_id);
    if (!saved) throw Error("Card changed. Reload before continuing.");
    setCards((current) =>
      current.map((c) => (c.lead_id === saved.lead_id ? saved : c)),
    );
    return saved;
  }
  async function send(card: PlaybookCard) {
    await post({
      op: "review",
      lead_id: card.lead_id,
      review_revision: card.review_revision,
    });
    const approve = await fetch("/api/outreach/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lead_id: card.lead_id,
        request_key: crypto.randomUUID(),
        draft_updated_at: card.draft_updated_at,
        recipient: card.email,
        sender_email: state.sender.sender_email,
        subject: card.email_subject,
        expected_body: messageBody(
          card.email_draft,
          state.identity.sender_name,
          state.identity.postal_address,
        ),
        confirmed: true,
      }),
    });
    const approval = await approve.json();
    if (!approve.ok) throw Error(approval.error || "Approval was held.");
    setLocked((v) => new Set(v).add(card.lead_id));
    const response = await fetch("/api/outreach/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(approval),
    });
    const result = await response.json();
    if (!response.ok || result.status !== "sent") return false;
    const fridayOrSaturday = [5, 6].includes(
      new Date(newYorkDay() + "T12:00:00Z").getUTCDay(),
    );
    toast(
      "Sent via Gmail • Follow-up call scheduled for " +
        (fridayOrSaturday ? "Monday" : "tomorrow"),
    );
    const article = deck.current?.querySelector(
      ".ir-morning > div:not([hidden]) > article",
    );
    if (!reduce && article && !deck.current?.hidden) {
      await article
        .animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 170,
          easing: "ease-out",
        })
        .finished.catch(() => {});
    }
    deckStarted.current = true;
    setIndex((i) => i + 1);
    setNotice(
      "Gmail confirmed one approved email. Check the lead's next-business-day call task.",
    );
    await refresh().catch(() =>
      setNotice("Sent via Gmail. Reload to refresh the remaining cards."),
    );
    router.refresh();
    return true;
  }
  async function skip() {
    const card = cards[index];
    await post({ op: "skip", lead_id: card.lead_id });
    deckStarted.current = true;
    setIndex((i) => i + 1);
  }
  async function callAction(
    call: PlaybookCall,
    checked: boolean,
    outcome?: (typeof OUTCOMES)[number],
  ) {
    const previous = state;
    setPendingCall(call.lead_id);
    setState((s) => ({
      ...s,
      calls_due: Math.max(
        0,
        s.calls_due +
          (call.checked === checked ||
          !call.follow_up_date ||
          call.follow_up_date > state.day
            ? 0
            : checked
              ? -1
              : 1),
      ),
      calls: s.calls.map((c) =>
        c.lead_id === call.lead_id ? { ...c, checked } : c,
      ),
    }));
    try {
      await post({
        op: outcome ? "call" : "check",
        lead_id: call.lead_id,
        checked,
        outcome,
        request_key: crypto.randomUUID(),
      });
      await refresh();
      router.refresh();
    } catch (error) {
      setState(previous);
      setNotice(
        error instanceof Error
          ? error.message
          : "Call check-off was not saved.",
      );
    } finally {
      setPendingCall(null);
    }
  }
  const connected =
    state.sender.state === "connected" &&
    state.sender.sender_email?.toLowerCase() === SENDER_EMAIL;
  const named =
    !!state.identity.sender_name.trim() &&
    resolvedText(state.identity.sender_name);
  const signed =
    named &&
    !!state.identity.postal_address.trim() &&
    resolvedText(state.identity.postal_address);
  const setupBlock =
    !named || !signed || !connected
      ? "Approval locked until Gmail, sender identity and signature are verified."
      : state.paused
        ? "Preparation paused. Resume to approve."
        : !state.sending_enabled
          ? "Enable sending in Connections before approval."
          : "";
  return (
    <div className="walkthrough">
      <header className="walkthrough-heading">
        <p className="eyebrow">
          Playbook ·{" "}
          {new Date(state.day + "T12:00:00Z").toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "America/New_York",
          })}{" "}
          · New York
        </p>
        <h1>{tab === "calls" ? "Calls" : "Morning 25"}</h1>
      </header>
      <details className="ir-status">
        <summary aria-label="Sending setup">
          {setupBlock ? "Set up sending" : "Sending ready"}
        </summary>
        <section aria-label="Sending setup" className="sending-setup">
          <ol>
            <li>
              <Link href="/dashboard/connections">
                1. Gmail ·{" "}
                {connected
                  ? "Connected"
                  : state.sender.state === "missing_sender_identity"
                    ? "Verify sender"
                    : state.sender.state === "disconnected"
                      ? "Disconnected"
                      : "Reconnect to verify"}
              </Link>
            </li>
            <li>
              <Link href="/dashboard/agents/advanced#sender-identity">
                2. Sender identity ·{" "}
                {named ? state.identity.sender_name : "Add name"}
              </Link>
            </li>
            <li>
              <Link href="/dashboard/agents/advanced#sender-identity">
                3. Signature ·{" "}
                {signed ? "Saved" : "Check name and postal address"}
              </Link>
            </li>
          </ol>
          <WorkerStatus onStatus={setOnline} />
          {state.paused && (
            <Link href="/dashboard/agents">
              Preparation paused · Open controls
            </Link>
          )}
          {!state.sending_enabled && (
            <Link href="/dashboard/connections">
              Sending disabled · Open connections
            </Link>
          )}
          {setupBlock && <p>{setupBlock}</p>}
        </section>
      </details>
      <Recap
        mode="playbook"
        chapters={[
          {
            key: "drafts",
            title: "Morning 25",
            label: "Morning 25",
            count: state.cards.length,
            detail: "Drafts to review · up to 25",
            href: state.cards.length ? "#pb-panel-drafts" : "#pb-prepare",
            action: state.cards.length ? "Review drafts" : "Open preparation",
          },
          {
            key: "calls",
            title: "Calls",
            label: "Follow-Up Calls",
            count: state.calls_due,
            detail: "Follow-ups due today or earlier",
            href: "#pb-panel-calls",
            action: "Open call list",
          },
        ]}
      />
      <div className="playbook">
        {notice && (
          <p className="pb-notice" role="status">
            {notice}
          </p>
        )}
        <section
          ref={deck}
          id="pb-panel-drafts"
          tabIndex={-1}
          role="tabpanel"
          aria-labelledby="pb-tab-drafts"
          hidden={tab !== "drafts"}
          onFocusCapture={() => {
            if (cards[index]) deckStarted.current = true;
          }}
        >
          {cards[index] ? (
            <div className="ir-morning" {...swipe}>
              <div className="ir-deck-tools">
                <Bumper
                  label="Morning card"
                  options={cards.map((_, i) => cardProgress(i, cards.length))}
                  index={index}
                  onChange={choose}
                  disabled={working}
                />
                <Arrows
                  move={move}
                  back={!working && index > 0}
                  next={!working && index < cards.length - 1}
                />
              </div>
              {cards.map((card, n) => (
                <div key={card.lead_id} hidden={n !== index}>
                  {" "}
                  <PlaybookDraftCard
                    key={card.lead_id}
                    card={card}
                    day={state.day}
                    identity={state.identity}
                    sender={state.sender}
                    setupBlock={setupBlock}
                    index={n}
                    onWorking={setWorking}
                    total={cards.length}
                    locked={locked.has(card.lead_id)}
                    onSave={save}
                    onSend={send}
                    onSkip={skip}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="pb-panel">
              <h2>
                {cards.length
                  ? cardProgress(index, cards.length)
                  : "No prepared cards yet"}
              </h2>
              <p>
                {cards.length
                  ? "Your current cards are reviewed. Follow up on calls or return later."
                  : "Prepare up to 25 drafts locally, or finish three source-backed audit points in Research. No messages have been sent."}
              </p>
              <button
                className="pb-button"
                onClick={() => {
                  deckStarted.current = false;
                  void refresh()
                    .then(() => setIndex(0))
                    .catch((error) =>
                      setNotice(
                        error instanceof Error
                          ? error.message
                          : "Could not refresh cards.",
                      ),
                    );
                }}
              >
                Refresh ready cards
              </button>
            </div>
          )}
        </section>
        <details
          className="ir-status"
          open={!cards.length}
          hidden={tab !== "drafts"}
        >
          <summary>Prepare drafts · {state.jobs.queued} queued</summary>
          <section
            id="pb-prepare"
            tabIndex={-1}
            hidden={tab !== "drafts"}
            className="pb-prep pb-panel"
            aria-label="Daily preparation"
          >
            <p>
              Morning preparation · aim for 8–9 AM. Local model:{" "}
              {state.provider === "ollama"
                ? state.model || "not selected"
                : "choose Ollama in Agent settings"}
              .
            </p>
            {state.paused && (
              <p>
                Preparation paused.{" "}
                <Link href="/dashboard/agents">
                  Open Agent control to resume it.
                </Link>
              </p>
            )}
            {preparing && <IrTransitionLoader label="Preparing drafts…" />}
            <div className="pb-prep-actions">
              <button
                className="pb-button pb-primary"
                disabled={preparing || state.paused}
                onClick={async () => {
                  setPreparing(true);
                  setNotice("");
                  try {
                    const result = await directiveRequest({
                      intent: "prepare",
                    });
                    await refresh();
                    setNotice(
                      `${result.prepared} native review templates prepared. Inspect the site and replace review prompts with sourced facts before approval. Nothing was sent.`,
                    );
                  } catch (e) {
                    setNotice(
                      e instanceof Error ? e.message : "Preparation failed.",
                    );
                  } finally {
                    setPreparing(false);
                  }
                }}
              >
                Prepare native drafts · no model needed
              </button>
              <button
                className="pb-button"
                disabled={
                  preparing ||
                  state.paused ||
                  state.provider !== "ollama" ||
                  (!state.local_runtime && !online)
                }
                onClick={() => runPreparation(true)}
              >
                {state.local_runtime || online
                  ? "Prepare Today’s 25 Drafts"
                  : "Connect your PC in Settings to prepare with Ollama"}
              </button>
              {state.jobs.queued > 0 && !preparing && (
                <button
                  className="pb-button"
                  onClick={() => runPreparation(false)}
                >
                  Continue local preparation
                </button>
              )}
              {preparing && (
                <button
                  className="pb-button"
                  onClick={() => {
                    running.current = false;
                    setNotice(
                      "Pausing after the current preparation. Nothing will be sent.",
                    );
                  }}
                >
                  Pause after this draft
                </button>
              )}
              <Link
                className="pb-button"
                href="/dashboard/agents?panel=settings"
              >
                Model &amp; preparation settings
              </Link>
            </div>
            <p>
              {state.jobs.succeeded} prepared · {state.jobs.queued} queued ·{" "}
              {state.jobs.running} working · {state.jobs.failed} need review. At
              most 25 new requests per day; existing limits still apply.
            </p>
          </section>
        </details>
        <section
          id="pb-panel-calls"
          tabIndex={-1}
          role="tabpanel"
          aria-labelledby="pb-tab-calls"
          hidden={tab !== "calls"}
        >
          <h2>Today&apos;s call list</h2>
          <p>
            Due today or overdue in New York time. Tap a number to open your
            phone dialer; then record what actually happened.
          </p>
          {state.calls.length > 0 && (
            <Sequence
              label="Follow-up call"
              key={state.call_page}
              disabled={pendingCall !== null}
            >
              {state.calls.map((call) => (
                <PlaybookCallCard
                  key={call.lead_id}
                  call={call}
                  pending={pendingCall !== null}
                  onCheck={(checked) => void callAction(call, checked)}
                  onOutcome={(outcome) => void callAction(call, true, outcome)}
                />
              ))}
            </Sequence>
          )}
          {!state.calls.length && (
            <p className="pb-panel">
              No call follow-ups due. Confirmed Gmail sends create the
              next-business-day reminder.
            </p>
          )}
          {state.call_total > 50 && (
            <div className="pb-actions">
              <button
                className="pb-button"
                disabled={state.call_page <= 1 || pendingCall !== null}
                onClick={() =>
                  void refresh(state.call_page - 1).catch(() =>
                    setNotice("Could not load calls. Check your connection."),
                  )
                }
              >
                Previous calls
              </button>
              <p>
                Page {state.call_page} of {Math.ceil(state.call_total / 50)}
              </p>
              <button
                className="pb-button"
                disabled={
                  state.call_page * 50 >= state.call_total ||
                  pendingCall !== null
                }
                onClick={() =>
                  void refresh(state.call_page + 1).catch(() =>
                    setNotice("Could not load calls. Check your connection."),
                  )
                }
              >
                Next calls
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
