import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { workspaceNextAction } from "@/lib/workspace-next-action";
import type { SpotlightSnapshot } from "@/lib/spotlight-data";
export function WorkspaceNextAction({
  snapshot,
}: {
  snapshot: SpotlightSnapshot;
}) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
  }).format(new Date());
  const action = workspaceNextAction(snapshot, today);
  return (
    <section
      aria-label="Next workspace action"
      className="workspace-next-action"
    >
      <div className="min-w-0">
        <p className="eyebrow mb-2 text-primary">Next up</p>
        <h2 className="text-lg font-semibold tracking-tight">{action.title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {action.reason}
        </p>
      </div>
      <Link href={action.href}>
        {action.label}
        <ArrowUpRight size={15} aria-hidden="true" />
      </Link>
    </section>
  );
}
