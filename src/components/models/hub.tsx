"use client";
import "@/components/agent/directive.css";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PRESETS, providerKinds } from "@/lib/models/contracts";
import { WorkerStatus } from "./worker-status";
import { ConnectLinks } from "./links";
type State = {
  connections: {
    id: string;
    revision: number;
    provider_kind: string;
    model_id: string;
    usage_enabled: boolean;
    verified_at: string;
  }[];
  settings: {
    batch_provider: string;
    mobile_provider: string;
    headless_8k: boolean;
    muse_manual: string;
  };
  workers: { id: string; name: string; revoked_at: string | null }[];
  queued: number;
};
export async function hubRequest(body?: unknown) {
  const r = await fetch("/api/agent/models", {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const v = await r.json();
  if (!r.ok) throw Error(v.error || "Connection unavailable");
  return v;
}
export function ModelHub() {
  const desired = useSearchParams().get("connect"),
    initialKind =
      desired &&
      providerKinds.includes(desired as (typeof providerKinds)[number])
        ? desired
        : "ollama";
  const [polish, setPolish] = useState(""),
    [output, setOutput] = useState(""),
    [usageApproved, setUsageApproved] = useState(false);
  const [state, setState] = useState<State | null>(null),
    [kind, setKind] = useState(initialKind),
    [base, setBase] = useState(PRESETS[initialKind] || "https://"),
    [model, setModel] = useState(
      initialKind === "ollama" ? "irrelevant-agent:8b" : "",
    ),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [health, setHealth] = useState("");
  useEffect(() => {
    let alive = true;
    hubRequest()
      .then((v) => {
        if (alive) setState(v);
      })
      .catch(() => {
        if (alive)
          setMessage(
            "Apply the Model Hub database update to configure connections.",
          );
      });
    return () => {
      alive = false;
    };
  }, []);
  async function run(body: unknown) {
    setBusy(true);
    setMessage("");
    try {
      const v = await hubRequest(body);
      if (v.connections) setState(v);
      else if (v.queued !== undefined)
        setMessage(`${v.queued} drafts queued for your PC.`);
      return v;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request unavailable");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="directive-ui space-y-5" aria-label="Model Connections">
      <h3>Model Connections</h3>
      <WorkerStatus />
      <p>
        Local Ollama is the default. Native guidance remains available on phone
        when your PC is offline.
      </p>
      <ConnectLinks provider={kind} />
      <details>
        <summary>Google mailbox &amp; ChatGPT account links</summary>
        <ConnectLinks provider="google" />
        <ConnectLinks provider="chatgpt" />
      </details>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          await run({
            op: "save",
            connection: {
              provider_kind: kind,
              expected_revision:
                state?.connections.find((c) => c.provider_kind === kind)
                  ?.revision ?? null,
              base_url: base,
              model_id: model,
              api_key: String(f.get("api_key") || ""),
              usage_enabled: f.get("usage") === "on",
            },
          });
          const input = form.elements.namedItem("api_key");
          if (input instanceof HTMLInputElement) input.value = "";
        }}
      >
        <label>
          Provider
          <select
            value={kind}
            onChange={(e) => {
              const k = e.target.value;
              setKind(k);
              setBase(PRESETS[k] || "https://");
              setModel(k === "ollama" ? "irrelevant-agent:8b" : "");
            }}
          >
            {providerKinds.map((k) => (
              <option key={k} value={k}>
                {k === "ollama"
                  ? "Ollama · Default, free local"
                  : k === "local_openai"
                    ? "LM Studio / Local OpenAI server"
                    : k}
              </option>
            ))}
          </select>
        </label>
        <label>
          Base URL
          <input
            value={base}
            onChange={(e) => setBase(e.target.value)}
            readOnly={kind !== "custom" && kind !== "local_openai"}
            required
            maxLength={500}
          />
        </label>
        <label>
          Installed / account model ID
          <input
            value={model}
            onChange={(e) => setModel(e.target.value)}
            required
            maxLength={100}
          />
        </label>
        {!["ollama", "local_openai"].includes(kind) && (
          <>
            <label>
              API key
              <input
                name="api_key"
                type="password"
                autoComplete="off"
                required
                maxLength={4096}
              />
            </label>
            <label>
              <input name="usage" type="checkbox" /> Enable billable use for
              this provider when I explicitly request it
            </label>
            <p>
              Verification lists models; it does not generate paid text. Your
              subscription and API billing are separate.
            </p>
          </>
        )}
        <button disabled={busy}>Verify &amp; Save</button>
      </form>
      <button
        disabled={busy}
        onClick={async () => {
          const h = await run({ op: "health" });
          if (h?.loaded) setHealth(JSON.stringify(h, null, 2));
        }}
      >
        Test Local Ollama
      </button>
      {health && (
        <pre className="max-w-full overflow-auto whitespace-pre-wrap">
          {health}
        </pre>
      )}
      {state && (
        <>
          <ul>
            {state.connections.map((c) => (
              <li key={c.id}>
                {c.provider_kind} · {c.model_id} · Verified{" "}
                {new Date(c.verified_at).toLocaleString()}
                <button
                  disabled={busy}
                  onClick={() =>
                    void run({ op: "remove", provider_kind: c.provider_kind })
                  }
                >
                  Disconnect {c.provider_kind}
                </button>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run({ op: "settings", ...state.settings });
            }}
          >
            <label>
              Morning 25 drafting
              <select
                value={state.settings.batch_provider}
                onChange={(e) =>
                  setState({
                    ...state,
                    settings: {
                      ...state.settings,
                      batch_provider: e.target.value,
                    },
                  })
                }
              >
                <option value="ollama">Paired PC · Qwen3 8B</option>
                {state.connections
                  .filter((c) => c.provider_kind !== "ollama")
                  .map((c) => (
                    <option key={c.id} value={c.provider_kind}>
                      {c.provider_kind} · explicit run only
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Mobile fallback
              <select
                value={state.settings.mobile_provider}
                onChange={(e) =>
                  setState({
                    ...state,
                    settings: {
                      ...state.settings,
                      mobile_provider: e.target.value,
                    },
                  })
                }
              >
                <option value="native">Native Directive Engine · $0</option>
                {state.connections
                  .filter(
                    (c) =>
                      !["ollama", "local_openai"].includes(c.provider_kind) &&
                      c.usage_enabled,
                  )
                  .map((c) => (
                    <option key={c.id} value={c.provider_kind}>
                      {c.provider_kind}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={state.settings.headless_8k}
                onChange={(e) =>
                  setState({
                    ...state,
                    settings: {
                      ...state.settings,
                      headless_8k: e.target.checked,
                    },
                  })
                }
              />{" "}
              Use 8192 context for headless batches (requires free VRAM; 4096
              recommended)
            </label>
            <label>
              Muse manual brand brief
              <textarea
                rows={5}
                maxLength={6000}
                value={state.settings.muse_manual}
                onChange={(e) =>
                  setState({
                    ...state,
                    settings: {
                      ...state.settings,
                      muse_manual: e.target.value,
                    },
                  })
                }
              />
            </label>
            <p>
              Source: muse_manual. Paste a reviewed brand brief; this does not
              sign in to Muse or train weights.
            </p>
            <button disabled={busy}>
              Save provider assignments &amp; brief
            </button>
          </form>
          <button disabled={busy} onClick={() => void run({ op: "queue" })}>
            Queue today’s 25 drafts for my PC
          </button>
          <p>
            {state.queued} drafts waiting. PC preparation uses local Ollama;
            automatic preparation never opts into cloud billing.
          </p>
          {state.workers.some((w) => !w.revoked_at) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const id = new FormData(e.currentTarget).get("worker");
                if (typeof id === "string" && id)
                  void run({ op: "revoke_worker", id });
              }}
            >
              <label>
                Paired PC
                <select required name="worker" defaultValue="">
                  <option value="">Choose a PC</option>
                  {state.workers
                    .filter((w) => !w.revoked_at)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} · {w.id.slice(0, 6)}
                      </option>
                    ))}
                </select>
              </label>
              <button disabled={busy}>Revoke PC access</button>
            </form>
          )}
        </>
      )}
      {state && (
        <section>
          <label>
            Request for the selected mobile provider
            <textarea
              value={polish}
              maxLength={6000}
              onChange={(e) => setPolish(e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={usageApproved}
              onChange={(e) => setUsageApproved(e.target.checked)}
            />{" "}
            I approve this request using my selected provider (cloud usage may
            be billed)
          </label>
          <button
            disabled={
              busy ||
              !usageApproved ||
              !polish ||
              state.settings.mobile_provider === "native"
            }
            onClick={async () => {
              const result = await run({
                op: "polish",
                provider_kind: state.settings.mobile_provider,
                prompt: polish,
                usage_approved: true,
              });
              if (result?.text) setOutput(result.text);
              setUsageApproved(false);
            }}
          >
            Draft with selected mobile provider
          </button>
          <button
            disabled={
              busy ||
              !usageApproved ||
              state.settings.batch_provider === "ollama"
            }
            onClick={async () => {
              const result = await run({
                op: "run_batch",
                usage_approved: true,
              });
              if (result)
                setMessage(
                  result.unknown_outcome
                    ? "Provider outcome uncertain. Review the task; no retry."
                    : result.processed
                      ? "One proposal prepared. Review it in Playbook."
                      : "No queued drafts. Queue today’s drafts first.",
                );
              setUsageApproved(false);
            }}
          >
            Run next queued draft with selected provider
          </button>
          {output && <p className="whitespace-pre-wrap">{output}</p>}
        </section>
      )}
      {message && <p role="status">{message}</p>}
      <p>
        ChatGPT account sign-in and the current conversation model are below. A
        failed account connection never switches to API billing.
      </p>
    </section>
  );
}
