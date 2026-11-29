import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireContext } from "@/lib/context";
import { localStudioEnabled, studioRequestURL } from "@/lib/studio/policy";
export async function GET(request: Request) {
  const { role } = await requireContext();
  if (role !== "owner")
    return new Response("Owner access required", { status: 403 });
  if (!localStudioEnabled(studioRequestURL(request).hostname))
    return new Response(
      "Open Studio in your local desktop app to edit media.",
      { status: 409 },
    );
  return new Response(
    await readFile(
      path.join(process.cwd(), "modules/cut/studio/static/index.html"),
    ),
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Frame-Options": "SAMEORIGIN",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; object-src 'none'",
      },
    },
  );
}
