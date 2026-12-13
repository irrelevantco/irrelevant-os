import { requireContext } from "@/lib/context";
import { appOrigin } from "@/lib/acquisition/origin";
import { approveOutreach } from "@/lib/acquisition/dispatch";
import {
  readDispatchJSON,
  dispatchFailure,
  dispatchHeaders,
} from "@/lib/acquisition/dispatch-http";
export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== appOrigin(request))
      return Response.json(
        { error: "Invalid origin" },
        { status: 403, headers: dispatchHeaders },
      );
    const c = await requireContext();
    if (c.role !== "owner") throw Error("owner_required");
    return Response.json(
      await approveOutreach(c, await readDispatchJSON(request)),
      { headers: dispatchHeaders },
    );
  } catch (error) {
    return dispatchFailure(error);
  }
}
