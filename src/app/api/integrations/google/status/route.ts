import { requireContext } from "@/lib/context";
import { appOrigin } from "@/lib/acquisition/origin";
import { googleStatus, verifyConnection } from "@/lib/acquisition/google";
const headers = { "Cache-Control": "private, no-store" };
async function owner() {
  const context = await requireContext();
  if (context.role !== "owner") throw Error("owner_required");
  return context;
}
function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const status =
    message === "owner_required"
      ? 403
      : message.startsWith("NEXT_REDIRECT")
        ? 401
        : 503;
  return Response.json(
    {
      error:
        status === 403
          ? "Organization owner required."
          : status === 401
            ? "Sign in to this workspace first."
            : "Google verification is unavailable. Check setup, reconnect if needed, and try again. No mail or event was sent.",
    },
    { status, headers },
  );
}
/** Metadata only; GET never refreshes tokens or contacts Google. */
export async function GET() {
  try {
    const c = await owner();
    return Response.json(await googleStatus(c.db, c.organization.id), {
      headers,
    });
  } catch (error) {
    return failure(error);
  }
}
/** Explicit provider verification, same-origin and owner-only. */
export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== appOrigin(request))
      return Response.json(
        { error: "Invalid origin" },
        { status: 403, headers },
      );
    const c = await owner();
    return Response.json(
      await verifyConnection(c.db, c.organization.id, c.user.id),
      { headers },
    );
  } catch (error) {
    return failure(error);
  }
}
