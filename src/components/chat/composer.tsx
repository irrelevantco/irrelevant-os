"use client";
import { WorkerStatus } from "@/components/models/worker-status";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowUp, Square, Settings2, Sparkles, X } from "lucide-react";
import { STARTERS } from "@/lib/chat/contracts";
import { PopInput } from "@/components/interaction/pop-input";
import { useExpressiveInput } from "@/components/interaction/preferences";
import { Tooltip } from "@/components/interaction/tooltip";
import { useAgent } from "./provider";
import { AgentSettings } from "./settings";
import { DirectivePanel } from "@/components/agent/directive-panel";
import "@/components/agent/directive.css";
export function AgentComposer({ dock = false }: { dock?: boolean }) {
  const agent = useAgent();
  const [focused, setFocused] = useState(false);
  const query = useSearchParams();
  const [settings, setSettings] = useState(false);
  const linkedSettings = !dock && query.get("panel") === "settings";
  function closeSettings() {
    setSettings(false);
    if (linkedSettings) {
      const url = new URL(window.location.href);
      url.searchParams.delete("panel");
      window.history.replaceState(null, "", url);
    }
  }
  const [expressive] = useExpressiveInput();
  const provider = agent.state?.settings.provider;
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!focused || !viewport) return;
    const sync = () =>
      document.documentElement.style.setProperty(
        "--ir-keyboard-inset",
        `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`,
      );
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      document.documentElement.style.removeProperty("--ir-keyboard-inset");
    };
  }, [focused]);
  const name = agent.loading
    ? "Loading agent…"
    : !agent.state
      ? "Agent unavailable"
      : provider === "ollama"
        ? `Ollama · ${agent.state?.settings.model || "choose model"}`
        : provider === "chatgpt"
          ? agent.state?.capabilities.chatgpt_connected
            ? "Using ChatGPT plan"
            : "ChatGPT plan · reconnect on Windows"
          : provider === "openai"
            ? "OpenAI · bounded API"
            : "Workspace guide";
  return (
    <div
      className={`ir-composer ${dock ? "ir-composer-floating" : ""}`}
      onFocusCapture={(e) => {
        if (e.target instanceof HTMLElement && e.target.closest("dialog"))
          setFocused(false);
        else if (
          e.target instanceof HTMLInputElement &&
          e.target.getAttribute("aria-label") === "Message iR Agent"
        )
          setFocused(true);
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setFocused(false);
      }}
    >
      {focused && (
        <div className="ir-prompt-chips" aria-label="Agent quick prompts">
          {STARTERS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={agent.busy || agent.loading}
              onClick={() => void agent.submit(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>
      )}
      <form
        aria-label={dock ? "Workspace agent composer" : "Agent chat composer"}
        onSubmit={(e) => {
          e.preventDefault();
          void agent.submit();
        }}
      >
        <Tooltip label="Model, memory and motion settings">
          <button
            type="button"
            className="ir-icon-button"
            aria-label="Agent settings"
            onClick={() => setSettings(true)}
          >
            <Settings2 size={17} />
          </button>
        </Tooltip>
        <PopInput
          aria-label="Message iR Agent"
          placeholder="Ask IR Agent anything about your leads, audits, or outreach..."
          value={agent.draft}
          onValue={agent.setDraft}
          expressive={expressive}
          maxLength={4096}
          autoComplete="off"
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              (e.nativeEvent.isComposing || e.keyCode === 229)
            )
              e.preventDefault();
          }}
        />
        {agent.busy ? (
          <Tooltip label="Stop this response">
            <button
              type="button"
              className="ir-send"
              aria-label="Stop agent response"
              onClick={agent.stop}
            >
              <Square size={14} />
            </button>
          </Tooltip>
        ) : (
          <Tooltip label="Send message">
            <button
              type="submit"
              className="ir-send"
              aria-label="Send agent message"
              disabled={!agent.draft.trim() || agent.loading || !agent.state}
            >
              <ArrowUp size={18} />
            </button>
          </Tooltip>
        )}
      </form>
      <div className="ir-composer-meta">
        <span className="ir-model-pill">{name}</span>
        {provider === "chatgpt" && (
          <a
            href="https://chatgpt.com/settings/usage"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Manage usage
          </a>
        )}
        <span>
          {agent.busy ? agent.status : "Review proposals before running work"}
        </span>
      </div>
      <AgentSettings
        open={settings || linkedSettings}
        onClose={closeSettings}
      />
    </div>
  );
}
export function AgentDock() {
  const pathname = usePathname();
  const agent = useAgent();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const [chat, setChat] = useState(false);
  const open = openedOn === pathname;
  const panelId = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open)
      panel.current
        ?.querySelector<HTMLInputElement>(
          chat
            ? '[aria-label="Message iR Agent"]'
            : '[aria-label="Directive goal"]',
        )
        ?.focus({ preventScroll: true });
  }, [open, chat]);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (
        !panel.current?.parentElement?.contains(event.target as Node) &&
        !document.querySelector("dialog[open]")
      ) {
        setOpenedOn(null);
        // Let the pointer focus another control before restoring focus on empty space.
        requestAnimationFrame(() => {
          if (document.activeElement === document.body)
            launcher.current?.focus({ preventScroll: true });
        });
      }
    }
    function escape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector("dialog[open]")
      ) {
        setOpenedOn(null);
        launcher.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  if (["/agent", "/dashboard/agent", "/dashboard/agents"].includes(pathname))
    return null;
  const close = () => {
    setOpenedOn(null);
    launcher.current?.focus({ preventScroll: true });
  };
  return (
    <aside
      className="ir-agent-dock directive-dock"
      data-expanded={open}
      aria-label="Persistent iR Agent"
    >
      {open && (
        <div
          id={panelId}
          ref={panel}
          className="ir-agent-popover directive-guide-popover surface-glass"
          role="region"
          aria-label="Quick Agent message"
          onKeyDown={(e) => {
            if (
              e.key === "Escape" &&
              !(e.target instanceof HTMLElement && e.target.closest("dialog"))
            ) {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
        >
          <div className="ir-agent-popover-heading">
            <span>iR Agent</span>
            <button
              type="button"
              aria-label="Close quick Agent"
              className="ir-icon-button"
              onClick={close}
            >
              <X size={16} />
            </button>
          </div>
          <div className="directive-dock-mode" aria-label="Agent mode">
            <button
              type="button"
              aria-pressed={!chat}
              onClick={() => setChat(false)}
            >
              Native guide
            </button>
            <button
              type="button"
              aria-pressed={chat}
              onClick={() => setChat(true)}
            >
              Open chat composer
            </button>
          </div>
          <WorkerStatus />
          {chat ? <AgentComposer dock /> : <DirectivePanel quick />}
        </div>
      )}
      <button
        ref={launcher}
        type="button"
        className="ir-agent-launcher"
        aria-label="Open iR Agent composer"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => (open ? close() : setOpenedOn(pathname))}
      >
        <Sparkles size={16} aria-hidden="true" />
        <span>{agent.busy ? "Agent responding…" : "Ask iR Agent"}</span>
      </button>
    </aside>
  );
}
