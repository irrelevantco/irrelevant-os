import { z } from "zod";
import { DispatchConflict } from "./dispatch";
export const dispatchHeaders = { "Cache-Control": "private, no-store" };
export async function readDispatchJSON(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new z.ZodError([]);
  const reader = request.body?.getReader();
  if (!reader) throw new z.ZodError([]);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 96000) {
        await reader.cancel();
        throw new z.ZodError([]);
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new z.ZodError([]);
  }
}
export function dispatchFailure(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const status =
    error instanceof DispatchConflict
      ? 409
      : error instanceof z.ZodError
        ? 400
        : message === "owner_required"
          ? 403
          : message.startsWith("NEXT_REDIRECT")
            ? 401
            : 503;
  return Response.json(
    {
      error:
        status === 409
          ? message
          : status === 400
            ? "Invalid single-message request."
            : status === 403
              ? "Organization owner required."
              : status === 401
                ? "Sign in first."
                : "Dispatch could not be confirmed. Check history before continuing.",
    },
    { status, headers: dispatchHeaders },
  );
}
