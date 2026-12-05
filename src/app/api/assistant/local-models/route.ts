import { z } from "zod";
import { localModelName } from "@/lib/chat/local-policy";
import {
  chatOwner,
  chatCapabilities,
  privateHeaders,
  chatFailure,
} from "@/lib/chat/server";
export async function GET() {
  try {
    await chatOwner();
    if (!(await chatCapabilities()).local)
      return Response.json(
        { error: "Local models require the bundled PC application." },
        { status: 403, headers: privateHeaders },
      );
    const r = await fetch("http://127.0.0.1:11434/api/tags", {
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
      redirect: "error",
    });
    if (!r.ok) throw Error("Ollama did not respond. Start it on this PC.");
    const data = z
      .object({
        models: z
          .array(
            z.object({
              name: z.string().max(100),
              size: z.number().optional(),
            }),
          )
          .max(100),
      })
      .parse(
        JSON.parse(
          await r.text().then((text) => {
            if (text.length > 131072) throw Error("Local model list too large");
            return text;
          }),
        ),
      );
    return Response.json(
      {
        models: data.models.filter((m) => {
          try {
            localModelName(m.name);
            return true;
          } catch {
            return false;
          }
        }),
      },
      { headers: privateHeaders },
    );
  } catch {
    return chatFailure(
      Error(
        "Ollama is not available on this PC. Install/start it and choose an installed chat/tool-capable model. No model was downloaded or paid provider used.",
      ),
      503,
    );
  }
}
