"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, MoreHorizontal, Plus, RefreshCw } from "lucide-react";
import { useAgent } from "./provider";
import { AgentComposer } from "./composer";
import {
  ACTION_LABELS,
  actionHref,
  type ChatAction,
} from "@/lib/chat/contracts";
import { FadeMenu } from "@/components/interaction/menu";
import { Dialog } from "@/components/interaction/controls";
import { StudioButton } from "@/components/studio/motion/button";
import { AgentControl } from "@/components/agents/forms";
import { AgentStarters } from "./starters";
function ActionCard({ action }: { action: ChatAction }) {
  const agent = useAgent();
  const href = actionHref(action);
  return (
    <article className="ir-action-card" aria-busy={agent.busy}>
      <p className="text-sm font-semibold">{ACTION_LABELS[action.kind]}</p>
      {action.lead_name && (
        <Link
          href={`/dashboard/leads/${action.lead_id}`}
          className="mt-1 block text-xs text-primary underline"
        >
          {action.lead_name}
        </Link>
      )}
      <p className="mt-1 text-xs text-muted-foreground">
        {action.result ||
          (action.status === "running"
            ? "Started · outcome not yet confirmed. Inspect the queue before retrying."
            : "Proposal only · nothing has run")}
      </p>
      {href ? (
        <Link href={href} className="ir-text-button mt-3 inline-flex">
          Open existing review workflow →
        </Link>
      ) : (
        <StudioButton
          className="mt-3"
          type="button"
          variant="outline"
          disabled={action.status !== "proposed" || agent.busy}
          onClick={() => void agent.execute(action)}
        >
          {action.status === "proposed"
            ? ACTION_LABELS[action.kind]
            : action.status === "done"
              ? "Recorded"
              : action.status === "error"
                ? "Held · inspect queue"
                : "Started · inspect queue"}
        </StudioButton>
      )}
      {action.status === "running" && (
        <Link
          href="/dashboard/agents/workflows"
          className="ir-text-button mt-2 inline-flex"
        >
          Inspect work and approvals →
        </Link>
      )}
      {action.kind === "run" && (
        <p className="mt-2 text-[10px] text-muted-foreground">
          May use previously approved provider allowances. This does not run
          automatic sending.
        </p>
      )}
    </article>
  );
}
export function AgentWorkspace() {
  const agent = useAgent();
  const scroll = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const [history, setHistory] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  useEffect(() => {
    if (agent.messages.length && following.current && scroll.current)
      scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [agent.messages, agent.actions]);
  return (
    <section className="ir-chat-workspace" aria-label="iR Agent chat">
      <header className="ir-chat-header">
        <div>
          <p className="eyebrow text-muted-foreground">
            Your workspace / iR Agent
          </p>
          <h1 className="mt-2 text-2xl font-semibold">
            Let&apos;s move the work forward.
          </h1>
        </div>
        <div className="flex items-center gap-1">
          <button
            className="ir-icon-button"
            type="button"
            aria-label="Conversation history"
            aria-expanded={history}
            onClick={() => setHistory((v) => !v)}
          >
            History
          </button>
          <button
            className="ir-icon-button"
            type="button"
            aria-label="New conversation"
            disabled={agent.busy}
            onClick={agent.newThread}
          >
            <Plus size={17} />
          </button>
          <FadeMenu
            label="Conversation options"
            icon={<MoreHorizontal size={18} />}
            items={[
              {
                label: "Refresh saved history",
                onSelect: () => void agent.load(agent.thread),
                disabled: agent.busy,
              },
              {
                label: "Delete this conversation",
                onSelect: () => setDeleting(true),
                disabled: !agent.thread || agent.busy,
              },
            ]}
          />
        </div>
      </header>
      {history && (
        <nav aria-label="Saved conversations" className="ir-chat-history">
          {!agent.state?.threads.length && (
            <p className="ir-help">No saved conversations yet.</p>
          )}
          {agent.state?.threads.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={agent.busy}
              aria-current={agent.thread === t.id ? "true" : undefined}
              onClick={() => {
                void agent.load(t.id);
                setHistory(false);
                following.current = true;
              }}
            >
              {t.title}
            </button>
          ))}
        </nav>
      )}
      <div
        ref={scroll}
        role="log"
        aria-label="Agent conversation"
        aria-live="off"
        className="ir-chat-messages"
        onScroll={() => {
          const node = scroll.current;
          if (!node) return;
          const near =
            node.scrollHeight - node.scrollTop - node.clientHeight < 80;
          following.current = near;
          setAtBottom(near);
        }}
      >
        {agent.loading ? (
          <p role="status" className="ir-help">
            Loading your private conversation…
          </p>
        ) : !agent.messages.length ? (
          <div className="ir-chat-welcome">
            <span className="ir-agent-monogram" aria-hidden="true">
              iR
            </span>
            <h2>One conversation. Your actual workspace.</h2>
            <p>
              Ask about the pipeline, choose the next prospect, or prepare a
              draft. Tool cards keep execution and external approval separate.
            </p>
            <AgentStarters />
          </div>
        ) : (
          agent.messages.map((message) => (
            <article
              key={message.id}
              className={`ir-chat-message ir-chat-${message.role}`}
              aria-label={
                message.role === "user" ? "Your message" : "Agent response"
              }
            >
              <div className="ir-message-label">
                {message.role === "user"
                  ? "You"
                  : message.provider === "workspace"
                    ? "iR Agent · workspace guide"
                    : `iR Agent · ${message.provider}`}
              </div>
              {message.body ? (
                <p className="whitespace-pre-wrap break-words">
                  {message.body}
                </p>
              ) : (
                <p role="status" className="ir-help">
                  {agent.busy ? agent.status : "No saved response text."}
                </p>
              )}
              {message.status === "error" || message.status === "stopped" ? (
                <p className="ir-help mt-2">
                  Partial response · not confirmed complete
                </p>
              ) : null}
              {agent.actions
                .filter((a) => a.message_id === message.id)
                .map((action) => (
                  <ActionCard key={action.id} action={action} />
                ))}
            </article>
          ))
        )}
      </div>
      {!atBottom && (
        <button
          className="ir-jump-latest"
          type="button"
          onClick={() => {
            following.current = true;
            setAtBottom(true);
            if (scroll.current)
              scroll.current.scrollTop = scroll.current.scrollHeight;
          }}
        >
          <ArrowDown size={14} />
          Jump to latest
        </button>
      )}
      {agent.error && (
        <div role="alert" className="ir-chat-error">
          {agent.error}
          <button
            type="button"
            className="ir-text-button ml-3"
            disabled={agent.busy}
            onClick={() => void agent.load(agent.thread)}
          >
            <RefreshCw size={12} />
            Refresh saved state
          </button>
        </div>
      )}
      <details className="ir-workflow-bar">
        <summary>Existing workflows and approvals</summary>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/agents/workflows">Work and approvals</Link>
          <AgentControl kind="resume" />
          <AgentControl kind="run" />
          {[
            ["Import my prospects", "imports"],
            ["Find businesses", "discover"],
            ["Research a business", "research"],
            ["Prepare or send email", "email"],
            ["Automation & timing", "automation"],
          ].map(([label, task]) => (
            <Link key={label} href={`/dashboard/agents/workflows?task=${task}`}>
              {label}
            </Link>
          ))}
        </div>
      </details>
      <AgentComposer />
      <p role="status" className="sr-only">
        {agent.busy ? "Agent is responding." : agent.status}
      </p>
      <Dialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this conversation?"
      >
        <p className="ir-help mb-5">
          This removes its messages and proposal cards. Saved memory notes are
          managed separately. Usage reservations remain so deletion cannot reset
          API allowances.
        </p>
        {deleteError && (
          <p role="alert" className="ir-error mb-4">
            {deleteError}
          </p>
        )}
        <div className="flex gap-3">
          <StudioButton variant="outline" onClick={() => setDeleting(false)}>
            Cancel
          </StudioButton>
          <StudioButton
            busy={deleteBusy}
            onClick={async () => {
              setDeleteBusy(true);
              try {
                await agent.forget();
                setDeleting(false);
              } catch (e) {
                setDeleteError(
                  e instanceof Error
                    ? e.message
                    : "Conversation could not be removed.",
                );
              } finally {
                setDeleteBusy(false);
              }
            }}
          >
            Delete conversation
          </StudioButton>
        </div>
      </Dialog>
    </section>
  );
}
