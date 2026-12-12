import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { GET } from "../../src/app/api/app-identity/route";
const require = createRequire(import.meta.url);
const { verifyHostedApplication } = require("../../desktop/config.cjs");
describe("hosted OS compatibility", () => {
  it("publishes only a versioned product marker, without account or backend settings", async () => {
    const response = GET();
    const data = await response.json();
    expect(Object.keys(data).sort()).toEqual([
      "application",
      "dashboard",
      "protocol",
      "version",
    ]);
    expect(data).toMatchObject({
      application: "irrelevant-os",
      protocol: 1,
      dashboard: "/dashboard",
    });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("cache-control")).toContain("public");
    await expect(
      verifyHostedApplication("https://os.example.test", async () => GET()),
    ).resolves.toBeUndefined();
  });
  it("rejects a Framer/HTML page, redirect, unrelated JSON and oversized marker", async () => {
    for (const response of [
      new Response("Page not found", {
        status: 404,
        headers: { "Content-Type": "text/html" },
      }),
      new Response("Company homepage", {
        headers: { "Content-Type": "text/html" },
      }),
      new Response(null, {
        status: 302,
        headers: { Location: "https://other.example.test" },
      }),
      Response.json({
        application: "another-product",
        protocol: 1,
        dashboard: "/dashboard",
      }),
      Response.json({
        application: "irrelevant-os",
        protocol: 99,
        dashboard: "/dashboard",
      }),
      Response.json({
        application: "irrelevant-os",
        protocol: 1,
        dashboard: "/admin",
      }),
      Response.json({
        application: "irrelevant-os",
        protocol: 1,
        dashboard: "/dashboard",
        extra: "x".repeat(3000),
      }),
    ])
      await expect(
        verifyHostedApplication(
          "https://company.example.test",
          async () => response,
        ),
      ).rejects.toThrow("not a company website or Framer page");
  });
  it("retains HTTPS validation and never sends credentials or follows redirects for discovery", async () => {
    await expect(
      verifyHostedApplication("http://company.example.test"),
    ).rejects.toThrow("HTTPS");
    const calls: { url: string; options: RequestInit }[] = [];
    await verifyHostedApplication(
      "https://os.example.test/dashboard",
      async (url: string, options: RequestInit) => {
        calls.push({ url, options });
        return GET();
      },
    );
    expect(calls[0].url).toBe("https://os.example.test/api/app-identity");
    expect(calls[0].options).toMatchObject({
      redirect: "error",
      credentials: "omit",
    });
    await expect(
      verifyHostedApplication("https://os.example.test", async () => {
        throw Error("Synthetic timeout");
      }),
    ).rejects.toThrow("could not be reached");
    await expect(
      verifyHostedApplication(
        "https://os.example.test",
        async () => new Response("Starting", { status: 503 }),
      ),
    ).rejects.toThrow("starting or temporarily unavailable");
  });
});
