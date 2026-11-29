import { afterEach, describe, expect, it, vi } from "vitest";
import {
  projectSchema,
  studioRequest,
} from "../../src/lib/studio/client-contracts";
afterEach(() => vi.unstubAllGlobals());
describe("native Studio transport", () => {
  it("accepts library summaries but rejects invalid clip approvals", () => {
    const summary = projectSchema.parse({ id: "fixture", name: "Source" });
    expect(summary.clips).toEqual([]);
    expect(summary.source).toBeNull();
    expect(
      projectSchema.safeParse({
        ...summary,
        clips: [
          {
            id: "clip",
            title: "One",
            start: 0,
            end: 2,
            ratio: "9:16",
            framing: "fit",
            captions: true,
            approval: "sent",
          },
        ],
      }).success,
    ).toBe(false);
  });
  it("preserves multipart boundaries and abort signals without caching private media", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"ok":true}'));
    vi.stubGlobal("fetch", fetch);
    const form = new FormData();
    form.set("file", new Blob(["fixture"]), "source.txt");
    const controller = new AbortController();
    await studioRequest(
      "/api/studio/engine/api/tools/audio",
      "POST",
      form,
      controller.signal,
    );
    expect(fetch).toHaveBeenCalledWith(
      "/api/studio/engine/api/tools/audio",
      expect.objectContaining({
        body: form,
        signal: controller.signal,
        cache: "no-store",
        headers: { "X-Cut-Request": "studio" },
      }),
    );
  });
  it("surfaces rejected mutations instead of reporting success", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response('{"detail":"Source is not ready."}', { status: 409 }),
        ),
    );
    await expect(
      studioRequest("/api/studio/engine/api/projects/fixture/render", "POST", {
        clips: [],
      }),
    ).rejects.toThrow("Source is not ready.");
  });
  it("handles expired sessions without treating the login HTML as project data", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue({
          redirected: true,
          url: "http://127.0.0.1:3030/login",
        }),
    );
    await expect(
      studioRequest("/api/studio/engine/api/projects"),
    ).rejects.toThrow("Sign in again");
  });
});
