"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  stateSchema,
  actionSchema,
  type ChatState,
  type ChatMessage,
  type ChatAction,
} from "@/lib/chat/contracts";
import { readAgentStream } from "@/lib/chat/stream";
import { useStudioNotice } from "@/components/studio/motion/provider";
type AgentValue = {
  state: ChatState | null;
  messages: ChatMessage[];
  actions: ChatAction[];
  thread: string | null;
  busy: boolean;
  loading: boolean;
  error: string;
  status: string;
  draft: string;
  setDraft: (s: string) => void;
  submit: (text?: string) => Promise<void>;
  stop: () => void;
  load: (id?: string | null, replace?: boolean) => Promise<void>;
  newThread: () => void;
  execute: (action: ChatAction) => Promise<void>;
  update: (payload: unknown) => Promise<void>;
  forget: () => Promise<void>;
};
const AgentContext = createContext<AgentValue | null>(null);
async function jsonRequest(
  url: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
) {
  const r = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal,
  });
  const data = await r.json().catch(() => ({
    error:
      "Agent connection interrupted. Check your sign-in and database update.",
  }));
  if (!r.ok) throw Error(data.error ?? "Agent request failed.");
  return data;
}
export function AgentProvider({
  organizationId,
  children,
}: {
  organizationId: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<ChatState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [actions, setActions] = useState<ChatAction[]>([]);
  const [thread, setThread] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState("");
  const alive = useRef(true);
  const abort = useRef<AbortController | null>(null);
  const historyAbort = useRef<AbortController | null>(null);
  const submitting = useRef(false);
  const currentThread = useRef<string | null>(null);
  const router = useRouter();
  const notify = useStudioNotice();
  const load = useCallback(
    async (id?: string | null, replace = true) => {
      historyAbort.current?.abort();
      const controller = new AbortController();
      historyAbort.current = controller;
      try {
        const next = stateSchema.parse(
          await jsonRequest(
            `/api/assistant${id ? `?thread=${encodeURIComponent(id)}` : ""}`,
            "GET",
            undefined,
            controller.signal,
          ),
        );
        if (
          !alive.current ||
          controller.signal.aborted ||
          next.organization_id !== organizationId
        )
          return;
        setState(next);
        if (replace) {
          setMessages(next.messages);
          setActions(next.actions);
          setThread(next.thread_id);
          currentThread.current = next.thread_id;
        }
        setError("");
      } catch (e) {
        if (!controller.signal.aborted && alive.current)
          setError(e instanceof Error ? e.message : "Agent unavailable.");
      } finally {
        if (alive.current) setLoading(false);
      }
    },
    [organizationId],
  );
  useEffect(() => {
    alive.current = true;
    let active = true;
    queueMicrotask(() => {
      if (active) void load();
    });
    return () => {
      active = false;
      alive.current = false;
      abort.current?.abort();
      historyAbort.current?.abort();
    };
  }, [load]);
  const submit = async (override?: string) => {
    const text = (override ?? draft).trim();
    if (!text || text.length > 4096 || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setStatus("Connecting…");
    setDraft("");
    router.push("/dashboard/agents", { scroll: false });
    const requestId = crypto.randomUUID();
    let assistantId = crypto.randomUUID();
    let accepted = false;
    let completed = false;
    let responseError = "";
    let finalStatus: "complete" | "stopped" | "error" = "complete";
    const initialThread = currentThread.current;
    const now = new Date().toISOString();
    setMessages((prev) => [
      ...prev,
      {
        id: requestId,
        role: "user",
        body: text,
        status: "complete",
        provider: "user",
        created_at: now,
      },
      {
        id: assistantId,
        role: "assistant",
        body: "",
        status: "running",
        provider: state?.settings.provider ?? "workspace",
        created_at: now,
      },
    ]);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request_id: requestId,
          thread_id: initialThread,
          text,
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) {
        const data = await response
          .json()
          .catch(() => ({ error: "Agent unavailable." }));
        throw Error(data.error ?? "Agent unavailable.");
      }
      if (
        !response.body ||
        !response.headers.get("content-type")?.includes("text/event-stream")
      )
        throw Error("Agent stream unavailable. Sign in again.");
      await readAgentStream(response.body, (event, raw) => {
        if (!alive.current) return;
        if (event === "start") {
          const data = z
            .object({
              thread_id: z.uuid().nullable(),
              message_id: z.uuid().nullable(),
              provider: z.string(),
              model: z.string(),
            })
            .parse(raw);
          accepted = true;
          currentThread.current = data.thread_id;
          setThread(data.thread_id);
          const previous = assistantId;
          if (data.message_id) assistantId = data.message_id;
          setMessages((m) =>
            m.map((x) =>
              x.id === previous
                ? { ...x, id: assistantId, provider: data.provider }
                : x,
            ),
          );
          setStatus(
            data.provider === "workspace"
              ? "Reading workspace records…"
              : `Responding · ${data.model}`,
          );
        } else if (event === "delta") {
          const data = z.object({ text: z.string() }).parse(raw);
          setMessages((m) =>
            m.map((x) =>
              x.id === assistantId ? { ...x, body: x.body + data.text } : x,
            ),
          );
        } else if (event === "action") {
          const action = actionSchema.parse(raw);
          setActions((a) =>
            a.some((x) => x.id === action.id) ? a : [...a, action],
          );
        } else if (event === "status") {
          setStatus(z.object({ text: z.string() }).parse(raw).text);
        } else if (event === "error") {
          responseError = z.object({ error: z.string() }).parse(raw).error;
          setError(responseError);
          finalStatus = "error";
        } else if (event === "done") {
          completed = true;
          const data = z.object({ status: z.string() }).parse(raw);
          finalStatus =
            data.status === "complete"
              ? "complete"
              : data.status === "stopped"
                ? "stopped"
                : "error";
          setStatus(
            finalStatus === "complete"
              ? "Response saved."
              : "Partial response · inspect before using.",
          );
        }
      });
      if (!completed)
        throw Error(
          responseError ||
            "Agent stream ended before completion was confirmed.",
        );
      if (accepted && alive.current) {
        await load(currentThread.current);
        if (responseError) setError(responseError);
      }
    } catch (e) {
      finalStatus = controller.signal.aborted ? "stopped" : "error";
      if (alive.current) {
        setError(
          controller.signal.aborted
            ? "Stopped. Any visible response is partial; no automatic retry was made."
            : e instanceof Error
              ? e.message
              : "Agent connection interrupted.",
        );
        if (!accepted) setDraft(text);
      }
    } finally {
      if (alive.current) {
        setMessages((m) =>
          m.map((x) =>
            x.id === assistantId ? { ...x, status: finalStatus } : x,
          ),
        );
        setBusy(false);
        setStatus(
          finalStatus === "complete"
            ? "Response complete."
            : "Response interrupted.",
        );
      }
      submitting.current = false;
    }
  };
  const update = async (payload: unknown) => {
    try {
      const result = await jsonRequest(
        "/api/assistant/settings",
        "POST",
        payload,
      );
      notify(result.message ?? "Agent settings saved.");
      await load(currentThread.current, false);
    } catch (e) {
      const text =
        e instanceof Error ? e.message : "Settings could not be saved.";
      setError(text);
      throw e;
    }
  };
  const execute = async (action: ChatAction) => {
    if (action.status !== "proposed" || submitting.current) return;
    setActions((a) =>
      a.map((x) => (x.id === action.id ? { ...x, status: "running" } : x)),
    );
    try {
      const result = await jsonRequest("/api/assistant/actions", "POST", {
        id: action.id,
      });
      if (!alive.current) return;
      setActions((a) =>
        a.map((x) =>
          x.id === action.id
            ? { ...x, status: result.status, result: result.message }
            : x,
        ),
      );
      notify(result.message);
    } catch (e) {
      if (!alive.current) return;
      const text =
        e instanceof Error ? e.message : "Action outcome needs inspection.";
      setActions((a) =>
        a.map((x) =>
          x.id === action.id ? { ...x, status: "error", result: text } : x,
        ),
      );
      notify(text, "error");
    }
  };
  const forget = async () => {
    if (!currentThread.current) return;
    await jsonRequest("/api/assistant", "DELETE", {
      thread_id: currentThread.current,
      confirm: true,
    });
    notify(
      "Conversation removed. Usage reservations remain for allowance enforcement.",
    );
    await load();
  };
  return (
    <AgentContext.Provider
      value={{
        state,
        messages,
        actions,
        thread,
        busy,
        loading,
        error,
        status,
        draft,
        setDraft,
        submit,
        stop: () => abort.current?.abort(),
        load,
        newThread: () => {
          if (submitting.current) return;
          setThread(null);
          currentThread.current = null;
          setMessages([]);
          setActions([]);
          setError("");
          setStatus("");
          setDraft("");
        },
        execute,
        update,
        forget,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
}
export function useAgent() {
  const context = useContext(AgentContext);
  if (!context) throw Error("Agent workspace is unavailable.");
  return context;
}
