"use client";
import { useActionState, useState, useEffect } from "react";
import Link from "next/link";
import { Recap } from "@/components/workspace/recap";
import { StepTransition } from "@/components/ui/StepTransition";
import { GmailBadge } from "@/components/gmail-badge";
import { previewCompanyBrand } from "@/app/brand-actions";
import { WorkspaceProcessing } from "./processing";
import { Brand } from "@/components/brand";
import { saveBlueprint } from "@/app/blueprint-actions";
import {
  PRESETS,
  GOALS,
  INDUSTRIES,
  defaultNavigation,
  goalsForPreset,
  type Blueprint,
} from "@/lib/workspace/blueprint";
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
  const preset = workflow === "company" ? "service" : workflow;
  const [draft, setDraft] = useState<Blueprint>(
    initial
      ? {
          ...initial,
          navigation: {
            ...initial.navigation,
            items: initial.navigation.items.some((i) => i.id === "playbook")
              ? initial.navigation.items
              : [
                  ...initial.navigation.items,
                  {
                    id: "playbook",
                    visible: initial.goals.includes("growth"),
                    pinned: false,
                    group: "Growth",
                  },
                ],
          },
        }
      : {
          identity: {
            website: verifiedWebsite ?? "",
            socials: [],
            reviewed: false,
          },
          preset,
          industry: preset === "service" ? "general" : preset,
          goals: goalsForPreset(preset),
          team_size: "solo",
          tips: true,
          navigation: defaultNavigation(goalsForPreset(preset), preset),
        },
  );
  const [customizing, setCustomizing] = useState(false);
  const [step, setStep] = useState(0);
  const [reading, setReading] = useState(false);
  const [brandError, setBrandError] = useState("");

  useEffect(() => {
    const open = () => {
      if (window.location.hash === "#customize") {
        setStep(3);
        setCustomizing(true);
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  const [state, action] = useActionState(saveBlueprint, {});
  const update = (patch: Partial<Blueprint>) =>
    setDraft((d) => ({ ...d, ...patch }));
  const choosePreset = (p: Blueprint["preset"]) => {
    const goals = goalsForPreset(p);
    update({
      preset: p,
      industry: p === "service" ? "general" : p,
      goals,
      navigation: defaultNavigation(goals, p),
    });
  };
  const changeGoal = (id: Blueprint["goals"][number], checked: boolean) => {
    const goals = checked
      ? [...draft.goals, id]
      : draft.goals.filter((g) => g !== id);
    update({ goals, navigation: defaultNavigation(goals, draft.preset) });
  };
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
  return (
    <>
      <Recap
        active={step}
        onSelect={setStep}
        disabled={reading}
        chapters={[
          {
            label: "Account",
            detail: "Check your workspace identity",
            action: "Review account",
            href: "#customize",
          },
          {
            label: "Business Type",
            detail: "Choose the tools your team needs",
            action: "Choose business",
            href: "#customize",
          },
          {
            label: "Connect Gmail",
            title: "Gmail",
            detail: "Check the mailbox for this workspace",
            action: "Check Gmail",
            href: "#customize",
          },
          {
            label: "Brand & Launch",
            detail: "Personalize your workspace",
            action: "Review brand",
            href: "#customize",
          },
        ]}
      />
      {afterHero}
      <form
        action={action}
        className="workspace-setup-stage surface-glass space-y-6"
        id="customize"
      >
        <WorkspaceProcessing />
        {reading && (
          <div className="setup-processing" role="status" aria-live="polite">
            <div className="space-y-5 rounded-3xl border border-primary/30 bg-card p-8">
              <Brand />
              <p>Reading your public website profile…</p>
            </div>
          </div>
        )}
        <input type="hidden" name="blueprint" value={JSON.stringify(draft)} />
        <input type="hidden" name="revision" value={revision} />
        <div className="setup-layout">
          <StepTransition step={step} tab>
            {step === 0 ? (
              <section className="setup-hero space-y-5">
                <Brand />
                <p className="eyebrow text-primary">
                  Your business. Your workspace.
                </p>
                <h2 className="setup-title">Build your position.</h2>
                <p className="text-sm text-muted-foreground">
                  Signed in as {email}. This setup belongs to{" "}
                  <strong>{organization}</strong>.
                </p>
                <p className="text-sm text-muted-foreground">
                  Your authenticated OS connection is active. Phone and PC share
                  records when you use this same backend and company. Studio
                  rendering runs on your PC.
                </p>
                {verifiedWebsite && (
                  <p className="text-xs text-muted-foreground">
                    Continue reads your verified public website to suggest
                    company details and an accent color. Review or edit them in
                    Brand &amp; Launch.
                  </p>
                )}
                <p className="setup-note">One company. The tools that fit.</p>
              </section>
            ) : step === 1 ? (
              <>
                <section className="space-y-4">
                  <h2 className="text-xl font-semibold">
                    What kind of company is this?
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Choose the closest starting point. You can change it later.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {Object.entries(PRESETS).map(([id, p]) => (
                      <label
                        key={id}
                        className={`flex cursor-pointer gap-3 rounded-2xl border p-4 ${draft.preset === id ? "border-primary bg-primary/5" : "border-border"}`}
                      >
                        <input
                          type="radio"
                          name="preset_choice"
                          value={id}
                          checked={draft.preset === id}
                          onChange={() =>
                            choosePreset(id as Blueprint["preset"])
                          }
                        />
                        <span>
                          <strong className="block text-sm">{p.label}</strong>
                          <span className="text-xs text-muted-foreground">
                            {p.detail}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {draft.preset === "service" && (
                    <Field label="Your service industry">
                      <Select
                        value={draft.industry}
                        onChange={(e) =>
                          update({
                            industry: e.target.value as Blueprint["industry"],
                          })
                        }
                      >
                        {(
                          [
                            "general",
                            "cleaning",
                            "trades",
                            "landscaping",
                            "food",
                            "beauty",
                          ] as const
                        ).map((id) => (
                          <option key={id} value={id}>
                            {INDUSTRIES[id]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  )}
                </section>{" "}
                <div className="space-y-7">
                  <section className="space-y-4">
                    <h2 className="text-xl font-semibold">
                      What do you want to organize?
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Select one or more. Changing these choices resets the
                      suggested navigation; customize it in Brand &amp; Launch.
                    </p>
                    {Object.entries(GOALS).map(([id, label]) => (
                      <label
                        key={id}
                        className="flex min-h-11 items-center gap-3 rounded-2xl border border-border p-4"
                      >
                        <input
                          type="checkbox"
                          checked={draft.goals.includes(
                            id as Blueprint["goals"][number],
                          )}
                          onChange={(e) =>
                            changeGoal(
                              id as Blueprint["goals"][number],
                              e.target.checked,
                            )
                          }
                        />
                        {label}
                      </label>
                    ))}
                    {!draft.goals.length && (
                      <p role="alert">Choose at least one type of work.</p>
                    )}
                  </section>

                  <section className="space-y-5">
                    <h2 className="text-xl font-semibold">
                      How should the workspace help?
                    </h2>
                    <Field label="Team size">
                      <Select
                        value={draft.team_size}
                        onChange={(e) =>
                          update({
                            team_size: e.target.value as Blueprint["team_size"],
                          })
                        }
                      >
                        <option value="solo">Just me</option>
                        <option value="2-10">2–10 people</option>
                        <option value="11-50">11–50 people</option>
                        <option value="51+">51 or more</option>
                      </Select>
                    </Field>
                    <label className="flex min-h-11 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={draft.tips}
                        onChange={(e) => update({ tips: e.target.checked })}
                      />
                      Show walkthroughs and contextual tips
                    </label>
                    <p className="text-xs text-muted-foreground">
                      This sets up the owner&apos;s workspace. Team invitations,
                      employee logins and finer permissions are separate future
                      work.
                    </p>
                  </section>
                </div>
              </>
            ) : step === 2 ? (
              <section className="space-y-4">
                <h2 className="text-xl font-semibold">Connect Gmail</h2>
                <GmailBadge />
                <p>
                  Open Connections in a new window to verify the sender for this
                  workspace. Return here to continue. You can skip this step and
                  connect later.
                </p>
                <a
                  className="workflow-bubble"
                  href="/dashboard/connections"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Google connections ↗
                </a>
              </section>
            ) : (
              <>
                <section className="space-y-5">
                  <h2 className="text-xl font-semibold">
                    Build your company profile
                  </h2>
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
                </section>
                <section className="space-y-4">
                  <h2 className="text-xl font-semibold">
                    Your company, your starting tools.
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {PRESETS[draft.preset].label} · {INDUSTRIES[draft.industry]}{" "}
                    · {draft.team_size} people
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCustomizing(!customizing)}
                    aria-expanded={customizing}
                  >
                    Customize tabs and sections
                  </Button>
                  {customizing && (
                    <div className="space-y-4">
                      <p className="text-xs leading-6 text-muted-foreground">
                        Display names and visibility do not change record types
                        or permissions. Overview, workspace setup and settings
                        always remain reachable. Arrow controls reorder tabs
                        within their section; stars place them in Pinned.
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
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          update({
                            navigation: defaultNavigation(
                              draft.goals,
                              draft.preset,
                            ),
                          })
                        }
                      >
                        Reset navigation to these answers
                      </Button>
                    </div>
                  )}
                  <p className="text-xs leading-6 text-muted-foreground">
                    No existing records are deleted or converted. Payroll is
                    preparation only; payment processing, tax filing and
                    employee self-service are not enabled by setup.
                  </p>
                  <Submit disabled={!draft.goals.length}>
                    Save my company workspace
                  </Submit>
                  <Feedback state={state} />
                  {state.success && (
                    <Link
                      className="workflow-bubble border-primary text-primary"
                      href="/dashboard"
                    >
                      Open my workspace →
                    </Link>
                  )}
                </section>
              </>
            )}
          </StepTransition>
          <aside
            aria-label="Live workspace preview"
            className="setup-preview surface-card"
          >
            <p className="text-primary">Workspace preview</p>
            <strong>{draft.identity.brand?.name || organization}</strong>
            <div key={draft.preset} className="preview-branches">
              <p>{PRESETS[draft.preset].label}</p>
              <GmailBadge />
              <div className="grid gap-3">
                {configuredNavigation(draft.navigation).map((g) => (
                  <div
                    key={g.title}
                    className="rounded-2xl border border-border bg-background/60 p-4"
                  >
                    <h3 className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                      {g.title}
                    </h3>
                    {g.items.map((i) => (
                      <p key={i.id} className="py-1 text-sm">
                        {i.label}
                        {i.href === "/dashboard/studio" &&
                          " · CUT Studio / Spotlight"}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
        <div className="flex justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={reading || step === 0}
            onClick={() => setStep((s) => s - 1)}
          >
            Back
          </Button>
          {step < 3 && (
            <Button
              type="button"
              disabled={reading || (step === 1 && !draft.goals.length)}
              onClick={async () => {
                if (step === 0 && verifiedWebsite && !draft.identity.brand) {
                  setReading(true);
                  setBrandError("");
                  try {
                    const imported = await previewCompanyBrand(verifiedWebsite);
                    update({
                      identity: {
                        ...draft.identity,
                        website: verifiedWebsite,
                        brand: imported.brand,
                        socials: imported.socials,
                        reviewed: false,
                      },
                    });
                  } catch (error) {
                    setBrandError(
                      error instanceof Error
                        ? error.message
                        : "Website suggestions unavailable. Enter branding manually in Brand & Launch.",
                    );
                  } finally {
                    setReading(false);
                  }
                }
                setStep((s) => s + 1);
              }}
            >
              Continue →
            </Button>
          )}
        </div>
      </form>
    </>
  );
}
