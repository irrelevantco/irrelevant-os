import { z } from "zod";
import { appOrigin } from "@/lib/acquisition/origin";
import {
  chatOwner,
  chatCapabilities,
  chatFailure,
  privateHeaders,
} from "@/lib/chat/server";
import { readChatJSON } from "@/lib/chat/http";
import { localModelName, warmLocalModel } from "@/lib/chat/local-policy";
export const maxDuration = 45;
let warming = false;
export async function POST(request: Request) {
  if (request.headers.get("origin") !== appOrigin(request))
    return new Response("Invalid origin", { status: 403 });
  try {
    await chatOwner();
    if (!(await chatCapabilities()).local)
      throw Error("Warm-up requires the bundled PC workspace.");
    const { model } = z
      .object({ model: z.string() })
      .strict()
      .parse(await readChatJSON(request));
    localModelName(model);
    if (warming)
      return Response.json(
        { error: "A local warm-up is already running." },
        { status: 409, headers: privateHeaders },
      );
    warming = true;
    try {
      await warmLocalModel(
        model,
        AbortSignal.any([request.signal, AbortSignal.timeout(30000)]),
      );
      return Response.json(
        {
          message:
            "Local model loaded. No prompt, research, email or training job was run. GPU placement still needs verification with ollama ps.",
        },
        { headers: privateHeaders },
      );
    } finally {
      warming = false;
    }
  } catch (e) {
    return chatFailure(e);
  }
}
