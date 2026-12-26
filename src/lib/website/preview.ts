import "server-only";
import { database } from "../neon/database";
import { websiteRPC } from "./rpc";
export function previewDB() {
  try {
    const db = database();
    return websiteRPC(
      (sql, values) => db.unsafe(sql, values),
      async (work) =>
        (await db.begin((tx) => work((q, p) => tx.unsafe(q, p)))) as Awaited<
          ReturnType<typeof work>
        >,
    );
  } catch {
    return null;
  }
}
export async function bodyOf(request: Request, limit: number) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
      "application/json" ||
    Number(request.headers.get("content-length")) > limit
  )
    return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
    return JSON.parse(Buffer.concat(parts).toString()) as unknown;
  } catch {
    return null;
  }
}
