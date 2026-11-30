"use client";
import { useEffect, useState } from "react";
import { z } from "zod";
import {
  chatGPTConnectionSchema,
  type ChatGPTConnectionState,
} from "@/lib/chat/contracts";
import { Dialog } from "@/components/interaction/controls";
import { useAgent } from "./provider";
export function ChatGPTConnection({
  model,
  onModel,
  busy,
}: {
  model: string;
  onModel: (model: string) => void;
  busy: boolean;
}) {
  const agent = useAgent();
  const [state, setState] = useState<ChatGPTConnectionState | null>(null);
  const [models, setModels] = useState<{ id: string; name: string }[]>([]);
  const [working, setWorking] = useState(false),
    [loadingModels, setLoadingModels] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const account = state?.accounts.find((a) => a.id === state.active_id);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        const r = await fetch("/api/assistant/chatgpt", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        if (active) setState(chatGPTConnectionSchema.parse(data));
      } catch (e) {
        if (active && !controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "Desktop connection unavailable.",
          );
      }
    }
    queueMicrotask(() => {
      if (active) void load();
    });
    const timer = setInterval(() => {
      if (active) void load();
    }, 2000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!account?.connected || account.notice_pending) return;
    const controller = new AbortController();
    let active = true;
    queueMicrotask(async () => {
      if (!active) return;
      setLoadingModels(true);
      try {
        const response = await fetch("/api/assistant/chatgpt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ op: "models", account_id: account.id }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok)
          throw Error(data.error || "Models could not be loaded.");
        const catalog = z
          .object({
            models: z.array(z.object({ id: z.string(), name: z.string() })),
          })
          .parse(data);
        if (active) {
          setModels(catalog.models);
          setError("");
        }
      } catch (e) {
        if (active && !controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "Models could not be loaded.",
          );
      } finally {
        if (active) setLoadingModels(false);
      }
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [account?.id, account?.connected, account?.notice_pending]);
  async function action(op: string, account_id?: string) {
    setWorking(true);
    setError("");
    try {
      const r = await fetch("/api/assistant/chatgpt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, ...(account_id ? { account_id } : {}) }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "ChatGPT connection unavailable");
      if (op === "models")
        setModels(
          z
            .object({
              models: z.array(z.object({ id: z.string(), name: z.string() })),
            })
            .parse(data).models,
        );
      else {
        setMessage(data.message || "Connection updated.");
        if (op === "select" || op === "disconnect") {
          onModel("");
          setModels([]);
        }
      }
      const next = await fetch("/api/assistant/chatgpt", { cache: "no-store" });
      if (next.ok) setState(chatGPTConnectionSchema.parse(await next.json()));
      if (["disconnect", "select", "acknowledge"].includes(op))
        await agent.load(agent.thread, false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "ChatGPT connection unavailable.",
      );
    } finally {
      setWorking(false);
    }
  }
  return (
    <div className="space-y-4 rounded-xl border border-border p-4">
      <p className="text-sm font-semibold">Use your ChatGPT plan</p>
      <p className="ir-help">
        Sign in through OpenAI in your browser. Eligible requests share your
        ChatGPT allowance and any credits you authorize there. Separate API
        billing stays off. OpenAI checks eligibility; local/open-source access
        does not grant commercial hosted access.
      </p>
      {state?.accounts.length ? (
        <label>
          Saved ChatGPT account
          <select
            value={state.active_id || ""}
            disabled={working || busy}
            onChange={(e) => void action("select", e.target.value)}
          >
            <option value="" disabled>
              Choose account
            </option>
            {state.accounts
              .filter((a) => a.connected)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.email} · {a.client_label}
                </option>
              ))}
          </select>
        </label>
      ) : null}
      {account && (
        <p className="ir-help">
          {account.connected ? "Connected" : "Signed out"}: {account.email} ·
          registration {account.client_label}. Model access is confirmed by a
          completed response, not sign-in alone.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="ir-text-button min-h-11"
          data-oai-siwc-button=""
          disabled={working || busy || state?.pending}
          onClick={() => void action("connect")}
        >
          Continue with ChatGPT
        </button>
        {state?.accounts
          .filter((a) => !a.connected)
          .map((a) => (
            <button
              key={a.id}
              type="button"
              className="ir-text-button min-h-11"
              disabled={working || busy || state.pending}
              onClick={() => void action("connect", a.id)}
            >
              Reconnect {a.email} · {a.client_label}
            </button>
          ))}
        {account?.connected && (
          <button
            type="button"
            className="ir-text-button min-h-11"
            disabled={working || busy}
            onClick={() => void action("disconnect", account.id)}
          >
            Sign out of ChatGPT
          </button>
        )}
        {state?.pending && (
          <button
            type="button"
            className="ir-text-button min-h-11"
            disabled={working}
            onClick={() => void action("cancel")}
          >
            Cancel sign-in
          </button>
        )}
      </div>
      {state?.pending && (
        <p role="status" className="ir-help">
          Finish authorization in your browser, then return here. The attempt
          expires after five minutes.
        </p>
      )}
      {account?.connected && (
        <>
          <button
            type="button"
            className="ir-text-button min-h-11"
            disabled={
              working || loadingModels || busy || account.notice_pending
            }
            onClick={() => void action("models", account.id)}
          >
            {loadingModels
              ? "Loading ChatGPT models…"
              : "Load my ChatGPT models"}
          </button>
          <label>
            ChatGPT model
            <select
              value={model}
              required
              disabled={working || loadingModels || busy || !models.length}
              onChange={(e) => onModel(e.target.value)}
            >
              <option value="">Choose an available model</option>
              {model && !models.some((m) => m.id === model) && (
                <option value={model} disabled>
                  {model} · saved selection
                </option>
              )}
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          {!loadingModels && !models.length && !account.notice_pending && (
            <p className="ir-help">
              No selectable models have been returned yet. Load the catalog
              again or check the connection message below. Sign-in alone does
              not confirm model access.
            </p>
          )}
          {!models.length && model && (
            <p className="ir-help">
              Saved selection: {model}. Load the current catalog to change it.
            </p>
          )}
        </>
      )}
      <a
        href="https://chatgpt.com/settings/usage"
        target="_blank"
        rel="noopener noreferrer"
        className="ir-text-button inline-flex min-h-11 items-center"
      >
        Manage ChatGPT usage and access ↗
      </a>
      <p className="ir-help">
        Connecting does not import your ChatGPT chats or memory. Submitted iR
        Agent messages and its scoped CRM context are sent to OpenAI. No email
        or billing permission changes.
      </p>
      {(message || state?.message) && (
        <p role="status" className="ir-help">
          {message || state?.message}
        </p>
      )}
      {error && (
        <p role="alert" className="ir-error">
          {error}
        </p>
      )}
      <Dialog
        open={Boolean(account?.notice_pending)}
        onClose={() => {
          if (account?.notice_pending && !working)
            void action("acknowledge", account.id);
        }}
        title="You're using your ChatGPT plan"
      >
        <p className="ir-help">
          Eligible AI requests from iRRELEVANT OS use your ChatGPT plan and any
          credits you permit in ChatGPT Settings. They share your plan limits.
          You can manage or revoke access there. Separate OpenAI API billing is
          off.
        </p>
        <a
          href="https://chatgpt.com/settings/usage"
          target="_blank"
          rel="noopener noreferrer"
          className="ir-text-button mt-4 inline-flex min-h-11 items-center"
        >
          Manage usage ↗
        </a>
        <button
          type="button"
          className="ir-text-button ml-5 min-h-11"
          disabled={working || !account}
          onClick={() => void action("acknowledge", account?.id)}
        >
          Got it
        </button>
      </Dialog>
    </div>
  );
}
