import { requireContext } from "@/lib/context";
import { acquireEngine } from "@/lib/studio/engine";
import {
  studioJSON,
  studioRequestURL,
  localStudioEnabled,
  studioPath,
  studioQuery,
  STUDIO_UPLOAD_LIMIT,
} from "@/lib/studio/policy";
import { z } from "zod";
export const runtime = "nodejs";
const summary = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/),
  name: z.string().min(1).max(100),
  client: z.string().max(100).default(""),
});
async function proxy(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { db, organization, role } = await requireContext();
  if (role !== "owner")
    return Response.json(
      { detail: "Workspace owner access required." },
      { status: 403 },
    );
  const url = studioRequestURL(request);
  if (!localStudioEnabled(url.hostname))
    return Response.json(
      {
        detail:
          "Rendering runs in your local desktop app. Hosted media processing is not enabled.",
      },
      { status: 409 },
    );
  let release: (() => void) | undefined;
  try {
    const route = studioPath(request.method, (await context.params).path);
    const query = studioQuery(url.searchParams);
    if (
      request.method !== "GET" &&
      (request.headers.get("origin") !== url.origin ||
        request.headers.get("x-cut-request") !== "studio")
    )
      return Response.json(
        { detail: "Reload Studio before making changes." },
        { status: 403 },
      );
    const length = request.headers.get("content-length");
    if (length && Number(length) > STUDIO_UPLOAD_LIMIT)
      return Response.json({ detail: "File exceeds 4 GB." }, { status: 413 });
    const { engine, release: done } = await acquireEngine(
      process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      organization.id,
    );
    release = done;
    const headers = new Headers({
      "x-cut-session": engine.token,
      "x-cut-request": "studio",
    });
    for (const h of ["content-type", "range"])
      if (request.headers.has(h)) headers.set(h, request.headers.get(h)!);
    let count = 0;
    const contentType = request.headers.get("content-type") ?? "";
    let body: BodyInit | undefined;
    if (request.body && contentType.startsWith("application/json")) {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        count += part.value.byteLength;
        if (count > 65536) {
          await reader.cancel();
          throw Error("Studio JSON exceeds 64 KiB.");
        }
        chunks.push(part.value);
      }
      body = JSON.stringify(
        studioJSON(
          request.method,
          route,
          JSON.parse(Buffer.concat(chunks).toString("utf8")),
        ),
      );
    } else if (request.body) {
      if (!contentType.startsWith("multipart/form-data;"))
        throw Error("Unsupported Studio content type.");
      body = request.body.pipeThrough(
        new TransformStream({
          transform(chunk, controller) {
            count += chunk.byteLength;
            if (count > STUDIO_UPLOAD_LIMIT)
              throw Error("Upload exceeds 4 GB.");
            controller.enqueue(chunk);
          },
        }),
      );
    }
    const init: RequestInit & { duplex?: string } = {
      method: request.method,
      headers,
      redirect: "error",
      signal: request.signal,
    };
    if (body) {
      init.body = body;
      if (typeof body !== "string") init.duplex = "half";
    }
    const response = await fetch(
      `${engine.url}/${route}${query ? `?${query}` : ""}`,
      init,
    );
    // Synchronize only project labels; source paths, captions and media remain on this PC.
    if (response.ok && route === "api/projects" && request.method === "POST") {
      const project = summary.parse(await response.json());
      const saved = await db.from("studio_projects").upsert({
        ...project,
        organization_id: organization.id,
        updated_at: new Date().toISOString(),
      });
      done();
      release = undefined;
      return Response.json(
        { ...project, metadata_saved: !saved.error },
        { status: 201 },
      );
    }
    const out = new Headers({ "Cache-Control": "private, no-store" });
    for (const h of [
      "content-type",
      "content-disposition",
      "content-range",
      "accept-ranges",
      "content-length",
    ])
      if (response.headers.has(h)) out.set(h, response.headers.get(h)!);
    const reader = response.body?.getReader();
    if (!reader) {
      done();
      release = undefined;
      return new Response(null, { status: response.status, headers: out });
    }
    const stream = new ReadableStream({
      async pull(controller) {
        try {
          const next = await reader.read();
          if (next.done) {
            done();
            controller.close();
          } else controller.enqueue(next.value);
        } catch (e) {
          done();
          controller.error(e);
        }
      },
      async cancel(reason) {
        done();
        await reader.cancel(reason);
      },
    });
    release = undefined;
    return new Response(stream, { status: response.status, headers: out });
  } catch (e) {
    release?.();
    return Response.json(
      {
        detail:
          e instanceof Error && /Studio|workspace|Upload/.test(e.message)
            ? e.message
            : "Studio request failed. Check the local runtime and try again.",
      },
      { status: 503 },
    );
  }
}
export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
