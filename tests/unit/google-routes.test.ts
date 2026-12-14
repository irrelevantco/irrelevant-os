import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { seal, unseal } from "../../src/lib/acquisition/crypto";
import { boundGrant } from "../../src/lib/models/links";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.cookie }),
}));
const mocks = vi.hoisted(() => ({
  cookie: vi.fn(),
  context: vi.fn(),
  status: vi.fn(),
  verify: vi.fn(),
  finish: vi.fn(),
}));
vi.mock("@/lib/context", () => ({ requireContext: mocks.context }));
vi.mock("@/lib/acquisition/google", async () => ({
  googleConfigured: () => true,
  googleStatus: mocks.status,
  verifyConnection: mocks.verify,
  finishConnection: mocks.finish,
  redirectUri: (await import("../../src/lib/acquisition/google-runtime"))
    .googleRedirectUri,
}));
import { GET, POST } from "../../src/app/api/integrations/google/status/route";
import { POST as start } from "../../src/app/api/integrations/google/start/route";
import { GET as callback } from "../../src/app/api/integrations/google/callback/route";
const web = "https://os.example.test";
const result = {
  state: "missing_sender_identity",
  sender_email: "contact.irrelevantcollective@gmail.com",
  runtime: "web",
  scopes: [],
  token_expires_at: null,
  last_verified_at: null,
  configured: true,
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("IRRELEVANT_DESKTOP", "false");
  vi.stubEnv("APP_URL", web);
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
  vi.stubEnv("GOOGLE_REDIRECT_URI", "");
  vi.stubEnv("GOOGLE_CLIENT_ID", "synthetic-client");
  vi.stubEnv(
    "OAUTH_TOKEN_ENCRYPTION_KEY",
    Buffer.alloc(32, 3).toString("base64"),
  );
  mocks.context.mockResolvedValue({
    db: {},
    role: "owner",
    organization: { id: "org" },
    user: { id: "user" },
  });
  mocks.status.mockResolvedValue(result);
  mocks.verify.mockResolvedValue(result);
});
afterEach(() => vi.unstubAllEnvs());
describe("Google metadata API permissions", () => {
  it("returns safe missing-identity metadata with no-store and no verification call", async () => {
    const response = await GET();
    expect(await response.json()).toEqual(result);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it("denies members and unauthenticated callers before reading credentials", async () => {
    mocks.context.mockResolvedValueOnce({ role: "member" });
    expect((await GET()).status).toBe(403);
    mocks.context.mockRejectedValueOnce(Error("NEXT_REDIRECT;/login"));
    expect((await GET()).status).toBe(401);
    expect(mocks.status).not.toHaveBeenCalled();
  });
  it("blocks cross-origin manual verification and does not invoke Google", async () => {
    expect(
      (
        await POST(
          new Request(`${web}/api/integrations/google/status`, {
            method: "POST",
            headers: { origin: "https://evil.example.test" },
          }),
        )
      ).status,
    ).toBe(403);
    expect(mocks.context).not.toHaveBeenCalled();
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it("verifies only the authenticated owner/organization and masks provider failure details", async () => {
    const request = () =>
      new Request(`${web}/api/integrations/google/status`, {
        method: "POST",
        headers: { origin: web },
      });
    expect((await POST(request())).status).toBe(200);
    expect(mocks.verify).toHaveBeenCalledWith({}, "org", "user");
    mocks.verify.mockRejectedValueOnce(Error("sensitive-provider-response"));
    const failure = await POST(request());
    expect(failure.status).toBe(503);
    expect(await failure.text()).not.toContain("sensitive-provider-response");
  });
});
describe("Google authorization/callback runtime binding", () => {
  it("refuses to start consent in a different organization after link approval", async () => {
    const key = Buffer.alloc(32, 7).toString("base64");
    vi.stubEnv("MODEL_CONNECTION_ENCRYPTION_KEY", key);
    mocks.cookie.mockReturnValueOnce({
      value: boundGrant("org-a", "user", key),
    });
    const response = await start(
      new Request(`${web}/api/integrations/google/start`, {
        method: "POST",
        headers: { origin: web },
        body: new FormData(),
      }),
    );
    expect(response.headers.get("location")).toBe(
      `${web}/dashboard/connections?google=workspace`,
    );
    expect(response.headers.get("set-cookie")).toBeNull();
  });
  it.each([false, true])(
    "binds consent and code exchange to the same redirect (desktop=%s)",
    async (desktop) => {
      const origin = desktop ? "http://127.0.0.1:43217" : web;
      vi.stubEnv("IRRELEVANT_DESKTOP", String(desktop));
      vi.stubEnv("APP_URL", origin);
      vi.stubEnv("NEXT_PUBLIC_APP_URL", web);
      vi.stubEnv(
        "GOOGLE_REDIRECT_URI",
        `${web}/api/integrations/google/callback`,
      );
      const response = await start(
        new Request(`${origin}/api/integrations/google/start`, {
          method: "POST",
          headers: { origin },
          body: new FormData(),
        }),
      );
      const consent = new URL(response.headers.get("location")!);
      const redirect = `${origin}/api/integrations/google/callback`;
      expect(consent.searchParams.get("redirect_uri")).toBe(redirect);
      const raw = decodeURIComponent(
        response.headers.get("set-cookie")!.match(/ir_google=([^;]+)/)![1],
      );
      const state = unseal<{ runtime: string; redirect: string }>(
        raw,
        "google-oauth-state",
      );
      expect(state).toMatchObject({
        runtime: desktop ? "desktop" : "web",
        redirect,
      });
      const returned = await callback(
        new NextRequest(
          `${redirect}?code=synthetic-code&state=${consent.searchParams.get("state")}`,
          { headers: { cookie: `ir_google=${encodeURIComponent(raw)}` } },
        ),
      );
      expect(returned.headers.get("location")).toBe(
        `${origin}/dashboard/connections?google=connected`,
      );
      expect(mocks.finish.mock.calls[0][5]).toBe(redirect);
    },
  );
  it("rejects a state from a different runtime before code exchange", async () => {
    const raw = seal(
      {
        state: "expected",
        verifier: "synthetic",
        org: "org",
        user: "user",
        expires: Date.now() + 10000,
        runtime: "desktop",
        redirect: `${web}/api/integrations/google/callback`,
      },
      "google-oauth-state",
    );
    const response = await callback(
      new NextRequest(
        `${web}/api/integrations/google/callback?code=synthetic&state=expected`,
        { headers: { cookie: `ir_google=${encodeURIComponent(raw)}` } },
      ),
    );
    expect(response.headers.get("location")).toContain("google=failed");
    expect(mocks.finish).not.toHaveBeenCalled();
  });
});
