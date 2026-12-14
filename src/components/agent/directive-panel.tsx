"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  DEFAULT_MEMORY,
  memorySchema,
  type DirectiveMemory,
  type DirectiveResult,
} from "@/lib/agent/directive-contracts";
export async function directiveRequest(body?: unknown) {
  const r = await fetch("/api/agent/directive", {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok)
    throw Error(data.error || "Directive request could not be completed.");
  return data;
}
export function DirectivePanel({ quick = false }: { quick?: boolean } = {}) {
  const [intent, setIntent] = useState("route"),
    [goal, setGoal] = useState(""),
    [result, setResult] = useState<DirectiveResult | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const output = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (result && quick) output.current?.scrollIntoView({ block: "nearest" });
  }, [result, quick]);
  async function run(kind = intent, text = goal) {
    setBusy(true);
    setError("");
    try {
      setResult(await directiveRequest({ intent: kind, goal: text }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Guide unavailable.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="directive-ui" aria-label="Native iR directives">
      {quick && (
        <nav aria-label="Quick directives">
          <button
            type="button"
            onClick={() => {
              setIntent("route");
              setGoal("");
              setResult(null);
              input.current?.focus();
            }}
          >
            Route an Idea
          </button>
          {[
            ["suggest_leads", "Suggest Erie Leads"],
            ["create_plan", "25-Draft Batch Plan"],
          ].map(([kind, text]) => (
            <button
              type="button"
              key={kind}
              disabled={busy}
              onClick={() => {
                setIntent(kind);
                setGoal(text);
                void run(kind, text);
              }}
            >
              {text}
            </button>
          ))}
          <Link href="/dashboard/replies">Check Replies &amp; Warm Leads</Link>
          <Link href="/dashboard/agents?panel=settings">Check PC Worker</Link>
        </nav>
      )}
      <p>Built-in guide · no external model or model usage charge</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <label>
          What do you need?
          <select value={intent} onChange={(e) => setIntent(e.target.value)}>
            <option value="route">Find the right tool</option>
            <option value="suggest_leads">Suggest prospects</option>
            <option value="create_plan">Make a practical plan</option>
            <option value="migration_plan">
              Plan an import or database update
            </option>
          </select>
        </label>
        <label>
          Your goal
          <input
            ref={input}
            aria-label="Directive goal"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            maxLength={1000}
            placeholder="Pitch Erie roofers a Spotlight video"
          />
        </label>
        <button disabled={busy} type="submit">
          {busy ? "Checking workspace…" : "Show my next steps"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div ref={output} className="directive-result" aria-live="polite">
          <h3>{result.title}</h3>
          <p>{result.summary}</p>
          <p>Memory revision {result.memory_revision}</p>
          <nav aria-label="Suggested workflow routes">
            {result.routes.map((r) => (
              <Link key={r.href} href={r.href} aria-label={r.label + " →"}>
                {r.label} · Open Route →
              </Link>
            ))}
          </nav>
          {result.steps.length > 0 && (
            <ol>
              {result.steps.map((s, i) => (
                <li key={`${result.memory_revision}-${i}-${s}`}>
                  <label>
                    <input type="checkbox" />
                    {s}
                  </label>
                </li>
              ))}
            </ol>
          )}
          {result.leads.length > 0 ? (
            <ul>
              {result.leads.map((l) => (
                <li key={l.id}>
                  <Link href={l.href}>{l.name}</Link>
                  <p>
                    Match score {l.score} · prioritization, not business quality
                  </p>
                  <ul>
                    {l.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            intent === "suggest_leads" && (
              <p>
                No matching prospects in this bounded review. Try another saved
                area or industry.
              </p>
            )
          )}
          {intent === "suggest_leads" && (
            <details>
              <summary>Three-point audit checklist</summary>
              <ul>
                {result.audit_template.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </details>
          )}
          <p>
            Plan checks are temporary. Open the actual tool to save work,
            approve an email or record a call.
          </p>
        </div>
      )}
      <Link href="/dashboard/workflows?memory=1#memory">
        Memory &amp; Directives
      </Link>
    </section>
  );
}
export function MemoryPanel({ open = false }: { open?: boolean }) {
  const [memory, setMemory] = useState<DirectiveMemory | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    directiveRequest()
      .then((s) => {
        if (active) setMemory(memorySchema.parse(s.memory));
      })
      .catch(() => {
        if (active)
          setMessage(
            "Memory could not be loaded. Check access and the database update.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  async function save() {
    if (!memory) return;
    setBusy(true);
    setMessage("");
    try {
      const updated = await directiveRequest({
        intent: "save_memory",
        memory: memorySchema.parse(memory),
      });
      setMemory(memorySchema.parse(updated));
      setMessage("Memory saved. No sending permission was enabled.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Memory was not saved.");
    } finally {
      setBusy(false);
    }
  }
  async function prepare() {
    setBusy(true);
    setMessage("");
    try {
      const r = await directiveRequest({ intent: "prepare" });
      setMessage(
        `${r.prepared} native review templates prepared; ${r.queued} requests added. Verify sources in Playbook. Nothing was sent.`,
      );
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Preparation did not finish.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      id="memory"
      className="directive-ui directive-memory"
      open={open || undefined}
    >
      <summary>Memory &amp; Directives</summary>
      <p>
        Saved for this organization. Structured areas, industries and daily
        limit drive the native rules. Written notes remain editable guidance;
        they do not execute code or override approval, privacy and safety
        limits.
      </p>
      {memory && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label>
            Operating directives
            <textarea
              value={memory.body}
              maxLength={12000}
              rows={12}
              onChange={(e) => setMemory({ ...memory, body: e.target.value })}
            />
          </label>
          <label>
            Target areas · one per line
            <textarea
              rows={4}
              value={memory.locations.join("\n")}
              onChange={(e) =>
                setMemory({ ...memory, locations: e.target.value.split("\n") })
              }
            />
          </label>
          <label>
            Target industries · one per line
            <textarea
              rows={4}
              value={memory.industries.join("\n")}
              onChange={(e) =>
                setMemory({ ...memory, industries: e.target.value.split("\n") })
              }
            />
          </label>
          {memory.audit_checks.map((check, i) => (
            <label key={i}>
              Audit check {i + 1}
              <input
                value={check}
                maxLength={1000}
                onChange={(e) =>
                  setMemory({
                    ...memory,
                    audit_checks: memory.audit_checks.map((v, n) =>
                      n === i ? e.target.value : v,
                    ),
                  })
                }
              />
            </label>
          ))}
          <label>
            Daily maximum · never more than 25
            <input
              type="number"
              min={1}
              max={25}
              value={memory.daily_limit}
              onChange={(e) =>
                setMemory({ ...memory, daily_limit: Number(e.target.value) })
              }
            />
          </label>
          <label>
            <input
              type="checkbox"
              role="switch"
              checked={memory.mode === "automatic_preparation"}
              onChange={(e) =>
                setMemory({
                  ...memory,
                  mode: e.target.checked ? "automatic_preparation" : "manual",
                })
              }
            />
            Automatic campaign preparation
          </label>
          <p>
            {memory.mode === "automatic_preparation"
              ? "Automatic preparation: native templates are prepared between 8–9 AM New York time while the signed-in workspace is open and preparation is resumed."
              : "Manual mode: prepare only when you click the button."}{" "}
            Every email still requires per-card human approval. No legacy drip
            campaign is enabled.
          </p>
          <button disabled={busy} type="submit">
            Save Memory &amp; Directives
          </button>
          <button disabled={busy} type="button" onClick={() => void prepare()}>
            Prepare today’s native drafts
          </button>
          <Link href="/dashboard/playbook">Review drafts in Playbook</Link>
          <Link href="/dashboard/agents">Resume or pause preparation</Link>
          <button
            type="button"
            onClick={() =>
              setMemory({ ...DEFAULT_MEMORY, revision: memory.revision })
            }
          >
            Load default Erie guidance into this form
          </button>
        </form>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
export function DirectiveAutoPreparation() {
  useEffect(() => {
    let stopped = false,
      busy = false;
    async function tick() {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const s = await directiveRequest();
        if (!stopped && s.memory.mode === "automatic_preparation")
          await directiveRequest({ intent: "auto_prepare" });
      } catch {
        /* Never retry a provider or send; next tick checks saved mode again. */
      } finally {
        busy = false;
      }
    }
    void tick();
    const id = setInterval(() => void tick(), 60000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, []);
  return null;
}
