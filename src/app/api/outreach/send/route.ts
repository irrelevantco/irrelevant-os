import { revalidatePath } from "next/cache";
import { requireContext } from "@/lib/context";
import { appOrigin } from "@/lib/acquisition/origin";
import { sendOutreach } from "@/lib/acquisition/dispatch";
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
    const result = await sendOutreach(c, await readDispatchJSON(request));
    revalidatePath("/dashboard", "layout");
    return Response.json(result, {
      status:
        result.status === "sent"
          ? 200
          : result.status === "unknown_outcome"
            ? 202
            : 502,
      headers: dispatchHeaders,
    });
  } catch (error) {
    return dispatchFailure(error);
  }
}
