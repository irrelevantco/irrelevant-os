"use client";
import { useRef, useActionState, useState, useEffect } from "react";
import { Progress } from "../interaction/sequence";
import { Bumper } from "../interaction/bumper";

import {
  generateNavigation,
  startingGoals,
  focusLabels,
  morning,
} from "@/lib/workspace/generate";
import { StepTransition } from "@/components/ui/StepTransition";
import { GmailBadge } from "@/components/gmail-badge";
import { previewCompanyBrand } from "@/app/brand-actions";
import { WorkspaceProcessing } from "./processing";

import { saveBlueprint } from "@/app/blueprint-actions";
import { PRESETS, INDUSTRIES, type Blueprint } from "@/lib/workspace/blueprint";
import { toolCatalog, configuredNavigation } from "@/lib/workspace-navigation";
import { Field, Feedback, Submit } from "@/components/forms";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
export function BlueprintBuilder({
  initial,
  revision,
  workflow,
  organization,
  email,
  verifiedWebsite,
  afterHero,
}: {
  afterHero?: React.ReactNode;
  organization: string;
  email: string;
  verifiedWebsite?: string;
  initial: Blueprint | null;
  revision: number;
  workflow: "agency" | "company" | "creator";
}) {
  const preset =
    initial?.preset ?? (workflow === "company" ? "service" : workflow);
  const [draft, setDraft] = useState<Blueprint>(() => {
    const answers = {
      preset,
      goals: initial?.goals ?? startingGoals(preset),
      team_size: initial?.team_size ?? "solo",
    } as const;
    return {
      ...answers,
      industry:
        initial?.industry ?? (preset === "service" ? "general" : preset),
      identity: initial?.identity ?? {
        website: verifiedWebsite ?? "",
        socials: [],
        reviewed: false,
      },
      tips: initial?.tips ?? true,
      navigation: generateNavigation(answers),
    };
  });
  const [step, setStep] = useState(0);
  const [manual, setManual] = useState(false);
  const [reading, setReading] = useState(false);
  const [brandError, setBrandError] = useState("");
  const [calendar, setCalendar] = useState("Checking Calendar…");
  const touch = useRef<[number, number] | null>(null);
  useEffect(() => {
    const open = () => {
      if (initial && location.hash === "#customize") {
        setDraft(initial);
        setManual(true);
        setStep(5);
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [initial]);
  useEffect(() => {
    if (step !== 4) return;
    let live = true;
    async function check() {
      try {
        const r = await fetch("/api/integrations/google/status", {
          cache: "no-store",
        });
        if (!r.ok) throw Error();
        const d = await r.json();
        if (live)
          setCalendar(
            d.state === "connected" &&
              (d.has_calendar_scope ||
                d.scopes?.includes(
                  "https://www.googleapis.com/auth/calendar.events.owned",
                ))
              ? "Google Calendar connected"
              : "Google Calendar not connected",
          );
      } catch {
        if (live) setCalendar("Calendar status unavailable");
      }
    }
    void check();
    window.addEventListener("focus", check);
    return () => {
      live = false;
      window.removeEventListener("focus", check);
    };
  }, [step]);
  const [state, action, pending] = useActionState(saveBlueprint, {});
  const update = (patch: Partial<Blueprint>) =>
    setDraft((d) => {
      const next = { ...d, ...patch };
      return patch.preset || patch.goals || patch.team_size
        ? { ...next, navigation: generateNavigation(next) }
        : next;
    });
  const moveTarget = (index: number, delta: number) => {
    const item = draft.navigation.items[index];
    if (!item.visible) return undefined;
    const peers = draft.navigation.items
      .map((v, i) => ({ v, i }))
      .filter(
        ({ v }) =>
          v.visible &&
          (item.pinned ? v.pinned : !v.pinned && v.group === item.group),
      );
    return peers[peers.findIndex((p) => p.i === index) + delta]?.i;
  };
  const move = (index: number, delta: number) => {
    const target = moveTarget(index, delta);
    if (target === undefined) return;
    const items = [...draft.navigation.items];
    [items[index], items[target]] = [items[target], items[index]];
    update({ navigation: { ...draft.navigation, items } });
  };
  const itemChange = (
    index: number,
    patch: Partial<Blueprint["navigation"]["items"][number]>,
  ) =>
    update({
      navigation: {
        ...draft.navigation,
        items: draft.navigation.items.map((item, i) =>
          i === index ? { ...item, ...patch } : item,
        ),
      },
    });

  const steps = [
    "Business type",
    "Organize",
    "Team size",
    "Brand",
    "Connect",
    "Review",
  ];
  const labels = [
    "What kind of business do you run?",
    "What do you organize?",
    "How big is your team?",
    "How should your brand appear?",
    "Connect Google now?",
    "Ready to build?",
  ];
  const blocked = reading || pending;
  const positions = useRef<number[]>([]);
  const go = (n: number) => {
    if (blocked || n < 0 || n > 5 || manual) return;
    const root = document.getElementById("customize");
    positions.current[step] = window.scrollY;
    if (positions.current[n] !== undefined)
      requestAnimationFrame(() =>
        window.scrollTo({ top: positions.current[n], behavior: "instant" }),
      );
    else if (root && root.getBoundingClientRect().top < 76)
      window.scrollBy({
        top: root.getBoundingClientRect().top - 80,
        behavior: "instant",
      });
    setStep(!draft.goals.length && n > 1 ? 1 : n);
  };
  const tabs = configuredNavigation(draft.navigation)
    .flatMap((g) => g.items)
    .filter(
      (t) => !["/dashboard/settings", "/dashboard/workspace"].includes(t.href),
    );
  const card =
    "flex items-center gap-3 cursor-pointer min-h-14 rounded-2xl p-3 border border-border bg-background has-checked:border-primary has-checked:text-primary text-base";
  return (
    <div className="mx-auto max-w-3xl" id="customize">
      <form
        action={action}
        onSubmit={(e) => {
          if (step !== 5 || !draft.goals.length) e.preventDefault();
        }}
        className="space-y-4"
      >
        <WorkspaceProcessing />
        <input type="hidden" name="blueprint" value={JSON.stringify(draft)} />
        <input type="hidden" name="revision" value={revision} />
        {!manual && (
          <div className="sticky top-20 z-10 rounded-3xl bg-background py-1">
            <p className="text-center font-semibold">
              Question {step + 1} of {steps.length}
            </p>
            <Progress index={step} total={steps.length} />
            <Bumper
              label="Setup step"
              options={steps}
              index={step}
              onChange={go}
              disabled={blocked}
              disableNext={!draft.goals.length && step === 1}
            />
            {step === 1 && !draft.goals.length && (
              <p className="text-center text-sm text-primary">
                Choose at least one item to continue.
              </p>
            )}
          </div>
        )}
        <div
          className="surface-glass rounded-3xl p-4 sm:p-7"
          onTouchStart={(e) => {
            touch.current =
              e.touches.length === 1 &&
              !(e.target as HTMLElement).closest(
                "input,textarea,select,button,a",
              )
                ? [e.touches[0].clientX, e.touches[0].clientY]
                : null;
          }}
          onTouchEnd={(e) => {
            const t = touch.current;
            touch.current = null;
            if (!t) return;
            const dx = e.changedTouches[0].clientX - t[0];
            if (
              Math.abs(dx) > 65 &&
              Math.abs(dx) > 2 * Math.abs(e.changedTouches[0].clientY - t[1])
            )
              go(step + (dx < 0 ? 1 : -1));
          }}
        >
          <StepTransition step={step} tab>
            <section className="space-y-4">
              <p className="eyebrow text-primary" aria-live="polite">
                {manual ? "Customize" : `${steps[step]}`}
              </p>
              <h2 className="text-2xl font-semibold tracking-tight">
                {manual ? "Your workspace" : labels[step]}
              </h2>
              {step === 0 && (
                <>
                  <p className="text-sm text-muted-foreground">
                    {organization} · {email}
                  </p>
                  {initial && (
                    <p>
                      Rebuilding replaces your tab names, order and visibility.
                      Your records stay intact.{" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          setDraft(initial);
                          setManual(true);
                          setStep(5);
                        }}
                      >
                        Customize existing tabs
                      </button>
                    </p>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(Object.keys(PRESETS) as Blueprint["preset"][]).map(
                      (p) => (
                        <label key={p} className={card}>
                          <input
                            type="radio"
                            name="business"
                            checked={draft.preset === p}
                            onChange={() =>
                              update({
                                preset: p,
                                industry: p === "service" ? "general" : p,
                                goals: startingGoals(p),
                              })
                            }
                          />
                          {PRESETS[p].label}
                        </label>
                      ),
                    )}
                  </div>
                </>
              )}
              {step === 1 && (
                <>
                  <p>
                    Choose all that apply. Your business tools stay included.
                  </p>
                  {(Object.keys(focusLabels) as Blueprint["goals"]).map((g) => (
                    <label key={g} className={card}>
                      <input
                        type="checkbox"
                        checked={draft.goals.includes(g)}
                        onChange={(e) =>
                          update({
                            goals: e.target.checked
                              ? [...draft.goals, g]
                              : draft.goals.filter((v) => v !== g),
                          })
                        }
                      />
                      {focusLabels[g]}
                    </label>
                  ))}
                  {!draft.goals.length && (
                    <p role="alert">Choose at least one focus.</p>
                  )}
                </>
              )}
              {step === 2 &&
                (["solo", "2-10", "11-50", "51+"] as const).map((n) => (
                  <label key={n} className={card}>
                    <input
                      type="radio"
                      name="team"
                      checked={draft.team_size === n}
                      onChange={() => update({ team_size: n })}
                    />
                    {n === "solo" ? "Just me" : n + " people"}
                  </label>
                ))}
              {step === 3 && (
                <>
                  <Field label="Industry">
                    <Select
                      value={draft.industry}
                      onChange={(e) =>
                        update({
                          industry: e.target.value as Blueprint["industry"],
                        })
                      }
                    >
                      {Object.entries(INDUSTRIES).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <p className="text-sm text-muted-foreground">
                    Optional public links help identify the company. These are
                    owner-provided references, not verified ownership or
                    connected social accounts.
                  </p>
                  <Field label="Company website (optional)">
                    <Input
                      type="url"
                      placeholder="https://yourcompany.com"
                      value={draft.identity.website}
                      maxLength={500}
                      onChange={(e) =>
                        update({
                          identity: {
                            ...draft.identity,
                            website: e.target.value,
                            reviewed: false,
                          },
                        })
                      }
                    />
                  </Field>
                  {verifiedWebsite && (
                    <p className="text-xs text-primary">
                      Website control verified during company admission:{" "}
                      {verifiedWebsite}
                    </p>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={reading || !draft.identity.website}
                    onClick={async () => {
                      setReading(true);
                      setBrandError("");
                      try {
                        const imported = await previewCompanyBrand(
                          draft.identity.website,
                        );
                        update({
                          identity: {
                            ...draft.identity,
                            brand: imported.brand,
                            socials: imported.socials,
                            reviewed: false,
                          },
                        });
                      } catch (e) {
                        setBrandError(
                          e instanceof Error
                            ? e.message
                            : "Website could not be read. Edit the profile manually.",
                        );
                      } finally {
                        setReading(false);
                      }
                    }}
                  >
                    {reading
                      ? "Reading public website…"
                      : "Read my website profile"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      update({
                        identity: {
                          ...draft.identity,
                          brand: {
                            name: organization,
                            description: "",
                            accent: "#D4F34A",
                            source: "manual",
                            source_url: null,
                            observed_at: new Date().toISOString(),
                          },
                        },
                      })
                    }
                  >
                    Enter branding manually
                  </Button>
                  {brandError && (
                    <p role="alert" className="text-sm text-destructive">
                      {brandError}
                    </p>
                  )}
                  {draft.identity.brand && (
                    <div className="space-y-4 rounded-2xl border border-border p-4">
                      <Field label="Company display name">
                        <Input
                          value={draft.identity.brand.name}
                          maxLength={100}
                          onChange={(e) =>
                            update({
                              identity: {
                                ...draft.identity,
                                brand: {
                                  ...draft.identity.brand!,
                                  name: e.target.value,
                                },
                              },
                            })
                          }
                        />
                      </Field>
                      <Field label="Company accent color">
                        <Input
                          type="color"
                          value={draft.identity.brand.accent}
                          onChange={(e) =>
                            update({
                              identity: {
                                ...draft.identity,
                                brand: {
                                  ...draft.identity.brand!,
                                  accent: e.target.value,
                                },
                              },
                            })
                          }
                        />
                      </Field>
                      <p className="text-xs text-muted-foreground">
                        {draft.identity.brand.description} ·{" "}
                        {draft.identity.brand.source === "manual"
                          ? "Owner-entered branding"
                          : `Originally suggested from ${draft.identity.brand.source_url}`}
                        . Review before saving. The OS keeps its charcoal and
                        lime theme.
                      </p>
                    </div>
                  )}
                  <Field label="Social profile links (one per line, up to five)">
                    <textarea
                      className="min-h-28 w-full rounded-xl border border-input bg-background p-3 text-base"
                      value={draft.identity.socials.join("\n")}
                      onChange={(e) =>
                        update({
                          identity: {
                            ...draft.identity,
                            socials: e.target.value.split("\n").slice(0, 5),
                            reviewed: false,
                          },
                        })
                      }
                    />
                  </Field>
                  <label className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={draft.identity.reviewed}
                      onChange={(e) =>
                        update({
                          identity: {
                            ...draft.identity,
                            reviewed: e.target.checked,
                          },
                        })
                      }
                    />
                    I reviewed these links for this company
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Website reading runs only when requested and respects
                    public-site restrictions. It does not connect a social
                    account or authorize outreach.
                  </p>
                </>
              )}
              {step === 4 && (
                <>
                  <GmailBadge />
                  <p>{calendar}</p>
                  <a
                    className="workflow-bubble"
                    target="_blank"
                    rel="noopener noreferrer"
                    href="/dashboard/connections"
                  >
                    Open Connections ↗
                  </a>
                  <p>
                    Return here after connecting, or choose Next to connect
                    later.
                  </p>
                </>
              )}
              {step === 5 && (
                <>
                  <p>
                    {draft.identity.brand?.name || organization} ·{" "}
                    {PRESETS[draft.preset].label} · {draft.team_size}
                  </p>
                  <h3 className="font-semibold">Your tabs</h3>
                  <div className="flex flex-wrap gap-2">
                    {tabs.map((t) => (
                      <span
                        key={t.href}
                        className="rounded-full border border-primary/40 px-4 py-2 text-primary"
                      >
                        {t.label}
                      </span>
                    ))}
                  </div>
                  <p>Morning 25 · {morning[draft.preset]}</p>
                  {initial && !manual && (
                    <p role="alert">
                      Building replaces saved tab names, order and visibility.
                      Leads, drafts and other records stay intact.
                    </p>
                  )}
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={draft.tips}
                      onChange={(e) => update({ tips: e.target.checked })}
                    />
                    Show tips
                  </label>
                  <Submit disabled={pending || !draft.goals.length}>
                    {manual ? "Save changes" : "Build my workspace"}
                  </Submit>
                  {manual && (
                    <>
                      <div className="space-y-4">
                        <p className="text-xs leading-6 text-muted-foreground">
                          Display names and visibility do not change record
                          types or permissions. Overview, workspace setup and
                          settings always remain reachable. Arrow controls
                          reorder tabs within their section; stars place them in
                          Pinned.
                        </p>
                        <h3 className="font-semibold">Sections</h3>
                        {draft.navigation.groups.map((g, i) => (
                          <div className="flex gap-2" key={g.id}>
                            <Field label={`Section name: ${g.id}`}>
                              <Input
                                value={g.label}
                                maxLength={40}
                                onChange={(e) =>
                                  update({
                                    navigation: {
                                      ...draft.navigation,
                                      groups: draft.navigation.groups.map(
                                        (v, n) =>
                                          n === i
                                            ? { ...v, label: e.target.value }
                                            : v,
                                      ),
                                    },
                                  })
                                }
                              />
                            </Field>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={i === 0}
                              aria-label={`Move ${g.label} section up`}
                              onClick={() => {
                                const groups = [...draft.navigation.groups];
                                [groups[i - 1], groups[i]] = [
                                  groups[i],
                                  groups[i - 1],
                                ];
                                update({
                                  navigation: { ...draft.navigation, groups },
                                });
                              }}
                            >
                              ↑
                            </Button>
                          </div>
                        ))}
                        <h3 className="font-semibold">Tools</h3>
                        {draft.navigation.items.map((item, i) => {
                          if (item.id === "payroll") return null;
                          const canonical =
                            toolCatalog.find((t) => t.id === item.id)?.label ??
                            item.id;
                          return (
                            <details
                              key={item.id}
                              className="rounded-2xl border border-border p-3"
                            >
                              <summary className="min-h-11 cursor-pointer text-sm">
                                {item.pinned ? "★ " : ""}
                                {item.label || canonical} ·{" "}
                                {item.visible ? "Shown" : "Hidden"}
                              </summary>
                              <div className="space-y-3 pt-3">
                                <p className="text-xs text-muted-foreground">
                                  Original tool: {canonical}
                                </p>
                                <Field label={`Display name for ${canonical}`}>
                                  <Input
                                    value={item.label ?? canonical}
                                    maxLength={40}
                                    onChange={(e) =>
                                      itemChange(i, { label: e.target.value })
                                    }
                                  />
                                </Field>
                                <Field label={`Section for ${canonical}`}>
                                  <Select
                                    value={item.group}
                                    onChange={(e) =>
                                      itemChange(i, {
                                        group: e.target
                                          .value as typeof item.group,
                                      })
                                    }
                                  >
                                    {draft.navigation.groups.map((g) => (
                                      <option key={g.id} value={g.id}>
                                        {g.label}
                                      </option>
                                    ))}
                                  </Select>
                                </Field>
                                <div className="flex flex-wrap gap-4">
                                  <label className="flex min-h-11 items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={item.visible}
                                      disabled={[
                                        "overview",
                                        "workspace",
                                        "settings",
                                      ].includes(item.id)}
                                      onChange={(e) =>
                                        itemChange(i, {
                                          visible: e.target.checked,
                                        })
                                      }
                                    />
                                    Show
                                  </label>
                                  <label className="flex min-h-11 items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={item.pinned}
                                      onChange={(e) =>
                                        itemChange(i, {
                                          pinned: e.target.checked,
                                          visible:
                                            e.target.checked || item.visible,
                                        })
                                      }
                                    />
                                    ★ Pin
                                  </label>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    disabled={moveTarget(i, -1) === undefined}
                                    onClick={() => move(i, -1)}
                                    aria-label={`Move ${canonical} up`}
                                  >
                                    ↑
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    disabled={moveTarget(i, 1) === undefined}
                                    onClick={() => move(i, 1)}
                                    aria-label={`Move ${canonical} down`}
                                  >
                                    ↓
                                  </Button>
                                </div>
                              </div>
                            </details>
                          );
                        })}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          history.replaceState(null, "", location.pathname);
                          setDraft({
                            ...draft,
                            navigation: generateNavigation(draft),
                          });
                          setManual(false);
                          setStep(0);
                        }}
                      >
                        Run setup again
                      </Button>
                    </>
                  )}
                </>
              )}
            </section>
          </StepTransition>
        </div>
        <Feedback state={state} />
      </form>
      {afterHero}
    </div>
  );
}
