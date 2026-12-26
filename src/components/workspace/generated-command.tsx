import { Recap } from "./recap";
import Link from "next/link";
import { configuredNavigation } from "@/lib/workspace-navigation";
import { INDUSTRIES, PRESETS, type Blueprint } from "@/lib/workspace/blueprint";
import { focusLabels, morning } from "@/lib/workspace/generate";
export function GeneratedCommand({
  blueprint: b,
  name,
}: {
  blueprint: Blueprint;
  name: string;
}) {
  const tabs = configuredNavigation(b.navigation)
    .flatMap((g) => g.items)
    .filter(
      (t) => !["/dashboard/settings", "/dashboard/workspace"].includes(t.href),
    );
  return (
    <section className="surface-glass mx-auto max-w-4xl space-y-6 rounded-3xl p-5 sm:p-10">
      <p className="eyebrow text-primary">
        Command · {PRESETS[b.preset].label}
      </p>
      <h1 className="text-4xl font-semibold tracking-tight">
        {b.identity.brand?.name || name}
      </h1>
      {b.preset === "service" && <p>{INDUSTRIES[b.industry]}</p>}
      <p>
        Organizing {b.goals.map((g) => focusLabels[g].toLowerCase()).join(", ")}{" "}
        · {b.team_size === "solo" ? "Just you" : b.team_size + " people"}
      </p>
      {tabs.length > 0 && (
        <Recap
          featured
          chapters={tabs.map((t) => ({
            label: t.label,
            title: t.href === "/dashboard/playbook" ? "Morning 25" : t.label,
            key: t.href,
            href: t.href,
            action:
              t.href === "/dashboard/playbook"
                ? "Open Morning 25"
                : "Open " + t.label,
            detail:
              t.href === "/dashboard/playbook"
                ? morning[b.preset]
                : "Open this tool in your workspace.",
          }))}
        />
      )}
      {tabs.some((t) => t.href === "/dashboard/playbook") && (
        <Link
          className="inline-flex min-h-12 items-center rounded-full border border-primary/40 px-5 text-primary"
          href="/dashboard/playbook"
        >
          Morning 25 · {morning[b.preset]}
        </Link>
      )}
      <h2 className="font-semibold">Your tabs</h2>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="flex min-h-12 items-center rounded-full border border-primary/40 px-5 text-primary"
          >
            {t.label}
          </Link>
        ))}
      </div>
      <Link
        className="inline-flex min-h-11 items-center underline"
        href="/dashboard/workspace#customize"
      >
        Customize this workspace
      </Link>
    </section>
  );
}
