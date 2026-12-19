import { workspaceBlueprint } from "@/lib/workspace/data";
import { StudioPicks } from "@/components/workspace/studio-picks";
import { ReferenceLibrary } from "@/components/studio/reference-library";
import { NativeStudio } from "@/components/studio/native-entry";
import { headers } from "next/headers";
import { requireContext } from "@/lib/context";
import { localStudioEnabled } from "@/lib/studio/policy";
import { PageHeading } from "@/components/page-heading";
import { Card } from "@/components/ui/card";
import { DatabaseUpdate } from "@/components/database-update";
import { missingDatabaseMigration } from "@/lib/database-failure";
import { StudioWalkthrough } from "@/components/studio/setup-walkthrough";
export const metadata = { title: "Studio" };
export default async function StudioPage() {
  const { db, organization, role } = await requireContext();
  if (role !== "owner")
    return <p>Studio is available to the workspace owner.</p>;
  const { blueprint } = await workspaceBlueprint();
  const h = await headers();
  const host = new URL(`http://${h.get("host") ?? "invalid"}`).hostname;
  const local = localStudioEnabled(host);
  const projects = await db
    .from("studio_projects")
    .select("*")
    .eq("organization_id", organization.id)
    .order("updated_at", { ascending: false })
    .limit(50);
  if (missingDatabaseMigration(projects.error)) return <DatabaseUpdate />;
  if (projects.error) throw Error("Could not load Studio projects.");
  const refs = await db
    .from("studio_references")
    .select("id,name,kind,source_filename,sha256,ratio")
    .eq("organization_id", organization.id)
    .order("created_at", { ascending: false })
    .limit(200);
  const pref = await db
    .from("studio_preferences")
    .select("creative_reference_id")
    .eq("organization_id", organization.id)
    .maybeSingle();
  if (
    missingDatabaseMigration(refs.error) ||
    missingDatabaseMigration(pref.error)
  )
    return <DatabaseUpdate />;
  if (refs.error || pref.error)
    throw Error("Could not load creative references.");
  const selected = refs.data.find(
    (r) => r.id === pref.data?.creative_reference_id,
  )?.ratio;
  const ratio = selected === "16:9" || selected === "1:1" ? selected : "9:16";
  return (
    <>
      {!local && (
        <PageHeading
          eyebrow="Studio / Powered by iRRELEVANT CUT"
          title="Make work that moves people."
          description="Edit clips, captions and audio with your PC. Project names sync to this workspace; media stays on the device."
        />
      )}
      {blueprint?.navigation.generated && (
        <StudioPicks
          assets={refs.data.map(({ id, name, kind }) => ({ id, name, kind }))}
        />
      )}
      <StudioWalkthrough local={local} />
      {local && (
        <>
          <h1 className="sr-only">Make work that moves people.</h1>
          <div id="studio-editor">
            <NativeStudio key={organization.id} defaultRatio={ratio} />
          </div>
          <details className="mt-6 rounded-lg border border-border p-4 text-sm">
            <summary className="cursor-pointer">
              Local runtime and media setup
            </summary>
            <p className="mt-3 text-muted-foreground">
              An existing CUT Python runtime is detected on Windows. For a new
              installation, follow docs/STUDIO.md to install Python 3.12, the
              locked CUT dependencies and FFmpeg. Transcription needs a
              downloaded local Whisper model. Studio never downloads a model
              automatically. Existing CUT libraries are retained separately.
            </p>
          </details>
        </>
      )}
      <ReferenceLibrary
        references={refs.data}
        selected={pref.data?.creative_reference_id ?? null}
      />
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Synced projects · latest 50</h2>
        {!projects.data.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No projects synced yet. Create one in the local Studio.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {projects.data.map((p) => (
              <Card key={p.id} className="p-4">
                <h3 className="font-semibold">{p.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {p.client || "Personal project"}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Media on PC · synced{" "}
                  {new Date(p.updated_at).toLocaleDateString("en-US", {
                    timeZone: "America/New_York",
                  })}
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
