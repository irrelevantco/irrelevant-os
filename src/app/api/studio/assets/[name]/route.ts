import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireContext } from "@/lib/context";
const assets: Record<string, string> = {
  "studio.js": "text/javascript",
  "tools.js": "text/javascript",
  "studio.css": "text/css",
  "hero.webp": "image/webp",
  "mark.svg": "image/svg+xml",
};
export async function GET(
  _: Request,
  context: { params: Promise<{ name: string }> },
) {
  const { role } = await requireContext();
  if (role !== "owner")
    return new Response("Owner access required", { status: 403 });
  const { name } = await context.params;
  const type = Object.hasOwn(assets, name) ? assets[name] : null;
  if (!type) return new Response("Not found", { status: 404 });
  return new Response(
    await readFile(path.join(process.cwd(), "modules/cut/studio/static", name)),
    { headers: { "Content-Type": type, "Cache-Control": "private, no-store" } },
  );
}
