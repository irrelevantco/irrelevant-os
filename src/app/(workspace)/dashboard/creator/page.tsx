import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext } from "@/lib/context";
import { workspaceExperience, creatorProfile } from "@/lib/creator/data";
import { emptyCreatorProfile } from "@/lib/creator/contracts";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { DatabaseUpdate } from "@/components/database-update";
import { CreatorProfileForm } from "@/components/creator/forms";
export const metadata = { title: "Creator foundation" };
export default async function Creator() {
  const { role } = await requireContext();
  if (role !== "owner") notFound();
  const experience = await workspaceExperience();
  if (experience.missing) return <DatabaseUpdate />;
  const profile = await creatorProfile();
  return (
    <>
      <PageHeading
        chapters={[
          {
            label: "Profile",
            detail: "Define your creative direction",
            action: "Open profile",
            href: "#page-tools",
          },
          {
            label: "Studio",
            detail: "Work on a new project",
            action: "Open Studio",
            href: "/dashboard/studio",
          },
        ]}
        eyebrow="iRRELEVANT Creator / Private foundation"
        title="Build an independent career."
        description="Your professional identity, current work and next milestone. Use the existing CRM for brand research and approved outreach."
      />
      <div className="mb-6 flex flex-wrap gap-4 text-sm text-primary">
        <Link className="underline" href="/dashboard/settings">
          Workspace settings
        </Link>
        <Link className="underline" href="/dashboard/leads">
          Shared CRM
        </Link>
        {profile && (
          <a className="underline" href="/dashboard/creator/export">
            Export creator profile (JSON)
          </a>
        )}
      </div>
      <Card className="mb-6 max-w-4xl p-5">
        <h2 className="font-semibold">
          Private draft · Self-reported information
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Saved revision {profile?.revision ?? 0}. No audience minimum, earnings
          claim or paid membership is required. Recommendations, goals and
          progress are editable; a goal is not an achieved result.
        </p>
      </Card>
      {experience.kind === "creator" ? (
        <div className="max-w-4xl">
          <CreatorProfileForm
            document={profile?.document ?? emptyCreatorProfile()}
            revision={profile?.revision ?? 0}
          />
        </div>
      ) : (
        <Card className="max-w-4xl p-5">
          <p>
            Choose the Creator experience in Workspace settings to edit this
            profile. Any saved profile remains private and exportable when you
            switch experiences.
          </p>
        </Card>
      )}
    </>
  );
}
