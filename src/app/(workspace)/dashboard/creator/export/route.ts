import { requireContext } from "@/lib/context";
import { creatorProfile, workspaceExperience } from "@/lib/creator/data";
import { profileExport } from "@/lib/creator/contracts";
export const dynamic = "force-dynamic";
export async function GET() {
  const { organization, role } = await requireContext();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (role !== "owner")
    return Response.json(
      { error: "Owner access required" },
      { status: 403, headers },
    );
  const p = await creatorProfile();
  if (!p)
    return Response.json(
      { error: "No saved creator profile" },
      { status: 404, headers },
    );
  return Response.json(profileExport(p.document, p.revision, organization), {
    headers: {
      ...headers,
      "Content-Disposition":
        'attachment; filename="irrelevant-creator-profile.json"',
    },
  });
  if ((await workspaceExperience()).missing)
    return Response.json(
      {
        error: "Apply the Creator foundation database update before exporting.",
      },
      { status: 409, headers },
    );
}
