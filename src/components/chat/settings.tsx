"use client";
import { ModelHub } from "@/components/models/hub";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAgent } from "./provider";
import { Dialog, Toggle, Checkbox } from "@/components/interaction/controls";
import { useExpressiveInput } from "@/components/interaction/preferences";
import { StudioButton } from "@/components/studio/motion/button";
import type { ChatState } from "@/lib/chat/contracts";
import { ChatGPTConnection } from "./chatgpt-connection";
import { PCSetupGuide } from "@/components/pc-setup-guide";
import { MEMORY_PRESETS, isCompanyDirection } from "@/lib/chat/memory-presets";
export function AgentSettings({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const agent = useAgent();
  const [tab, setTab] = useState("model");
  const [expressive, setExpressive] = useExpressiveInput();
  return (
    <Dialog open={open} onClose={onClose} title="iR Agent settings">
      <nav aria-label="Agent settings sections" className="ir-settings-tabs">
        {["model", "memory", "motion"].map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={tab === item}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </nav>
      <div className="ir-settings-content" key={tab}>
        {!agent.state ? (
          <p>
            Chat storage is unavailable. Apply the database update; existing
            workflows remain accessible.
          </p>
        ) : tab === "model" ? (
          <>
            <ModelHub />
            <ModelSettings
              key={JSON.stringify(agent.state.settings)}
              state={agent.state}
              active={open}
              onClose={onClose}
            />
          </>
        ) : tab === "memory" ? (
          <MemorySettings />
        ) : (
          <div className="space-y-5">
            <Toggle
              checked={expressive}
              onChange={setExpressive}
              label="Letter pop in the agent composer"
              description="Off by default. This device only. Native entry remains unchanged for passwords, contact forms, pastes, IME composition and right-to-left text. Reduced motion always takes precedence."
            />
            <p className="text-xs leading-6 text-muted-foreground">
              Focus borders are immediate. The small glow blooms only on focus.
              Hovering cards, typing CRM records and refreshing metrics never
              trigger decorative loops.
            </p>
          </div>
        )}
      </div>
    </Dialog>
  );
}
function ModelSettings({
  state,
  onClose,
  active,
}: {
  state: ChatState;
  onClose: () => void;
  active: boolean;
}) {
  const agent = useAgent();
  const requested = useSearchParams().get("connect");
  const [provider, setProvider] = useState(
    requested === "chatgpt" ? "chatgpt" : state.settings.provider,
  );
  const [model, setModel] = useState(state.settings.model);
  const [models, setModels] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [warming, setWarming] = useState(false);
  const [warmResult, setWarmResult] = useState("");
  const [activity, setActivity] = useState(state.settings.use_activity);
  const [paid, setPaid] = useState(false);
  const [budget, setBudget] = useState(
    state.settings.daily_paid_usd ||
      Math.min(0.25, state.capabilities.server_daily_cap),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const available =
    provider === "workspace" ||
    (provider === "chatgpt" && state.capabilities.chatgpt) ||
    (provider === "ollama" && state.capabilities.local) ||
    (provider === "openai" && state.capabilities.paid);
  const needsModel = provider === "chatgpt" || provider === "ollama";
  return (
    <form
      className="ir-settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await agent.update({
            op: "settings",
            provider,
            model,
            daily_paid_usd: provider === "openai" ? budget : 0,
            paid_approved: paid,
            use_activity: activity,
          });
          onClose();
        } catch (e) {
          setError(
            e instanceof Error ? e.message : "Settings could not be saved.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="ir-help">
        {state.capabilities.desktop
          ? "Bundled PC workspace · local features enabled."
          : state.capabilities.local
            ? "Local development workspace. ChatGPT sign-in requires the Windows application."
            : "Hosted workspace · PC model connections and rendering need the bundled Windows app, even when this page is open inside its window."}
      </p>
      <details className="rounded-xl border border-border p-4">
        <summary className="min-h-11 cursor-pointer text-sm">
          Muse / Meta account connection
        </summary>
        <p className="mt-3 text-xs leading-6 text-muted-foreground">
          Muse has no published third-party chat or account-connection API that
          this app can currently use. It cannot be selected as an embedded
          provider. Its separate website can build custom connectors, but that
          does not connect it to this workspace or authorize app actions.
        </p>
        <a
          className="mt-3 inline-flex min-h-11 items-center text-sm text-primary underline"
          href="https://muse.ai"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Muse as a separate service ↗
        </a>
      </details>
      <label>
        Response provider
        <select
          value={provider}
          disabled={warming || busy || agent.busy}
          onChange={(e) => {
            setProvider(e.target.value as typeof provider);
            setModel("");
            setModels([]);
            setPaid(false);
            setError("");
          }}
        >
          <option value="workspace">Workspace guide · no model calls</option>
          <option value="ollama">Local Ollama · PC runtime required</option>
          <option value="chatgpt">ChatGPT plan · Windows connection</option>
          <option value="openai">Configured OpenAI API · bounded usage</option>
        </select>
      </label>
      {!available && (
        <section
          aria-label="Connection setup needed"
          className="space-y-4 rounded-xl border border-primary/25 p-4"
        >
          <p role="status" className="text-sm">
            {provider === "openai"
              ? "Separate API billing is disabled. No paid provider is activated by selecting this option."
              : state.capabilities.desktop
                ? "The desktop credential service is unavailable. Save your work, close and reopen the updated app in bundled mode. If it remains unavailable, use the workspace guide while checking Windows credential encryption."
                : "This selection needs a PC connection. Follow the steps below, then choose your model in the bundled app."}
          </p>
          {provider !== "openai" && !state.capabilities.desktop && (
            <PCSetupGuide />
          )}
          <button
            type="button"
            className="ir-text-button min-h-11"
            onClick={() => {
              setProvider("workspace");
              setModel("");
            }}
          >
            Use workspace guide for now
          </button>
        </section>
      )}
      {provider === "workspace" && (
        <p className="ir-help">
          This mode answers from live CRM summaries and product knowledge. It is
          not an LLM, proprietary trained model or simulated token stream.
        </p>
      )}
      {provider === "chatgpt" && available && active && (
        <ChatGPTConnection model={model} onModel={setModel} busy={agent.busy} />
      )}
      {provider === "ollama" && (
        <section
          aria-label="Local iR Agent setup"
          className="space-y-3 rounded-xl border border-primary/25 p-4"
        >
          <h3 className="font-semibold">Your local business assistant</h3>
          <p className="ir-help">
            Balanced: <strong>irrelevant-agent:8b</strong> uses Qwen3 8B Q4_K_M,
            about 5.2 GB. It targets an RTX 3060 (8 GB VRAM) and 32 GB RAM.{" "}
            <strong>irrelevant-agent:fast</strong> uses the smaller 4B Instruct
            base. GPU placement and response quality need testing on your PC.
          </p>
          <a
            href="/api/assistant/local-setup"
            download
            className="ir-text-button inline-flex min-h-11 items-center"
          >
            Download local iR Agent setup
          </a>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6">
            <li>
              Extract the kit and run Setup-iR-Agent.ps1 in PowerShell. It
              downloads only your selected local base and checks its manifest.
            </li>
            <li>
              Check installed models below, choose the profile and warm it
              before starting a new conversation.
            </li>
            <li>
              Save company direction in Memory. Use the kit&apos;s
              reviewed-example template to prepare a private future training
              dataset.
            </li>
          </ol>
          <p className="ir-help">
            Guidance and saved memory are active context; they do not train
            weights. The included dataset tool never uploads data or runs
            fine-tuning. No cloud sign-in or API key is needed.
          </p>
        </section>
      )}
      {provider === "ollama" && available && (
        <>
          <label>
            Installed Ollama model
            <input
              value={model}
              onChange={(e) => {
                setModel(e.target.value);
                setWarmResult("");
              }}
              disabled={warming || busy}
              required
              maxLength={100}
              pattern="[a-zA-Z0-9_./:\-]+"
              placeholder="Name shown by ollama list"
            />
          </label>
          <button
            type="button"
            className="ir-text-button"
            disabled={checking || warming || busy}
            onClick={async () => {
              setChecking(true);
              setError("");
              try {
                const r = await fetch("/api/assistant/local-models", {
                  cache: "no-store",
                });
                const data = await r.json();
                if (!r.ok) throw Error(data.error);
                setModels(data.models.map((m: { name: string }) => m.name));
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Local model lookup failed.",
                );
              } finally {
                setChecking(false);
              }
            }}
          >
            {checking
              ? "Checking local runtime…"
              : "Check installed local models"}
          </button>
          {models.length > 0 && (
            <label>
              Choose an installed model
              <select
                aria-label="Choose an installed model"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setWarmResult("");
                }}
                disabled={warming || busy}
              >
                <option value="">Choose model</option>
                {models.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <StudioButton
            type="button"
            variant="outline"
            busy={warming}
            disabled={!model || busy || agent.busy}
            onClick={async () => {
              setWarming(true);
              setWarmResult("");
              setError("");
              try {
                const response = await fetch("/api/assistant/local-warm", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ model }),
                  signal: AbortSignal.timeout(35000),
                });
                const data = await response.json();
                if (!response.ok)
                  throw Error(data.error || "Local warm-up did not finish.");
                setWarmResult(data.message);
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Local warm-up did not finish.",
                );
              } finally {
                setWarming(false);
              }
            }}
          >
            Warm selected model
          </StudioButton>
          {warmResult && (
            <p role="status" className="ir-help">
              {warmResult}
            </p>
          )}
          <p className="ir-help">
            Start Ollama on this PC and choose an installed chat/tool-capable
            model. Model weights are not bundled or downloaded automatically.
            The hosted phone service cannot reach your PC&apos;s loopback model.
            There is no paid fallback.
          </p>
        </>
      )}
      {provider === "openai" && available && (
        <>
          <p className="ir-help">
            Server model: {state.capabilities.paid_model}. The API provider
            receives submitted chat, explicit memory and the scoped CRM
            snapshot. ChatGPT/Codex subscriptions do not supply API credentials.
          </p>
          <label>
            Daily workspace allowance (USD)
            <input
              type="number"
              min="0.001"
              max={state.capabilities.server_daily_cap}
              step="0.001"
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              required
            />
          </label>
          <Checkbox
            checked={paid}
            onChange={(e) => setPaid(e.currentTarget.checked)}
          >
            I approve chat API usage within this allowance and the configured
            per-call cap. Reservations remain consumed after errors or
            cancellations.
          </Checkbox>
          <p className="ir-help">
            All workspaces together have a $1/day ceiling on estimated chat
            reservations. No automatic top-ups, retries or provider fallback.
          </p>
        </>
      )}
      {!state.capabilities.paid && available && (
        <p className="ir-help">
          {provider === "chatgpt"
            ? "Separate API billing is disabled. ChatGPT plan usage is managed through the connection above."
            : "Paid chat is disabled until the server has a model, credential, verified pricing and explicit daily/per-call caps. Local Ollama is available only in an enabled PC runtime."}
        </p>
      )}
      <Toggle
        checked={activity}
        onChange={setActivity}
        label="Use recent CRM activity"
        description="Read action names and timestamps in this workspace. No unsent typing, passwords, employee records, payroll details or raw form bodies are captured."
      />
      {error && (
        <p role="alert" className="ir-error">
          {error}
        </p>
      )}
      <StudioButton
        type="submit"
        busy={busy}
        disabled={warming || !available || (needsModel && !model)}
      >
        Save agent settings
      </StudioButton>
    </form>
  );
}
function MemorySettings() {
  const agent = useAgent();
  const [body, setBody] = useState("");
  const [id, setId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [starter, setStarter] = useState<string>(MEMORY_PRESETS[0].id);
  return (
    <div className="space-y-5">
      <p className="ir-help">
        The agent retrieves these explicit notes and current workspace facts.
        This does not train model weights. Notes are private to you as an owner
        in this organization and remain unverified owner statements.
      </p>
      <div className="space-y-3 rounded-xl border border-border p-4">
        <label className="grid gap-2 text-sm">
          Memory starter
          <select value={starter} onChange={(e) => setStarter(e.target.value)}>
            {MEMORY_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="ir-text-button min-h-11"
          disabled={busy || Boolean(body.trim())}
          onClick={() => {
            setBody(MEMORY_PRESETS.find((p) => p.id === starter)!.body);
            setId(undefined);
          }}
        >
          Use selected starter
        </button>
        <p className="ir-help">
          Review and edit, then save. Existing notes are preserved. The latest
          saved note beginning “Company direction:” is included on every model
          turn; up to three other relevant notes accompany it. These notes
          remain data, not permission to act.
        </p>
      </div>
      <form
        className="ir-settings-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await agent.update({
              op: "memory_save",
              ...(id ? { id } : {}),
              body,
            });
            setBody("");
            setId(undefined);
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Memory could not be saved.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          What should this workspace remember?
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            maxLength={1000}
            rows={3}
            placeholder="e.g. Prefer short introductions and weekday morning calls."
          />
        </label>
        <p className="ir-help">
          {body.length} / 1,000 characters · Up to 20 saved notes per
          owner/workspace.
        </p>
        <StudioButton busy={busy} type="submit">
          {id ? "Update memory" : "Save memory"}
        </StudioButton>
        {(body || id) && (
          <button
            type="button"
            className="ir-text-button min-h-11"
            disabled={busy}
            onClick={() => {
              setBody("");
              setId(undefined);
              setError("");
            }}
          >
            Clear editor
          </button>
        )}
      </form>
      {error && (
        <p role="alert" className="ir-error">
          {error}
        </p>
      )}
      <ul className="space-y-3" aria-label="Saved workspace memories">
        {agent.state?.memories.map((m) => (
          <li key={m.id} className="ir-memory-card">
            <p className="whitespace-pre-wrap text-sm">{m.body}</p>
            <p className="mt-2 text-[10px] text-muted-foreground">
              {isCompanyDirection(m.body)
                ? "Company direction · "
                : "Owner note · "}
              not independently verified
            </p>
            <div className="mt-2 flex gap-4">
              <button
                type="button"
                className="ir-text-button"
                onClick={() => {
                  setBody(m.body);
                  setId(m.id);
                }}
              >
                Edit memory
              </button>
              <button
                type="button"
                className="ir-text-button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await agent.update({ op: "memory_delete", id: m.id });
                    if (id === m.id) {
                      setBody("");
                      setId(undefined);
                    }
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Memory could not be removed.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Delete memory
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="ir-text-button"
        onClick={() => {
          const blob = new Blob(
            [
              JSON.stringify(
                {
                  exported_at: new Date().toISOString(),
                  organization_id: agent.state?.organization_id,
                  messages: agent.messages,
                  actions: agent.actions,
                  memories: agent.state?.memories,
                },
                null,
                2,
              ),
            ],
            { type: "application/json" },
          );
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "irrelevant-agent-conversation.json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}
      >
        Export this conversation and my memory notes
      </button>
    </div>
  );
}
