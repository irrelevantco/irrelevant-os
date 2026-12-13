import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  googleRedirectUri,
  googleRuntime,
} from "../../src/lib/acquisition/google-runtime";
import { appOrigin } from "../../src/lib/acquisition/origin";
import {
  googleHealth,
  type GoogleMetadata,
} from "../../src/lib/acquisition/google-health";
import {
  googleStatus,
  verifyConnection,
  credentialKeyId,
  type Db,
} from "../../src/lib/acquisition/google";
import { seal, unseal } from "../../src/lib/acquisition/crypto";
import { GOOGLE_SCOPES } from "../../src/lib/acquisition/google-http";
const now = Date.parse("2026-12-13T12:00:00Z");
const email = "contact.irrelevantcollective@gmail.com";
const identity = {
  sender_name: "Synthetic operator",
  sender_email: email,
  postal_address: "123 Test Street",
};
const metadata: GoogleMetadata = {
  sender_email: email,
  scopes: GOOGLE_SCOPES,
  token_expires_at: "2026-12-13T13:00:00Z",
  last_verified_at: "2026-12-13T12:00:00Z",
  runtime: "web",
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe("Google runtime and sender health", () => {
  it("uses the web canonical URL and never an unrelated callback override", () => {
    expect(
      googleRedirectUri("https://os.example.test", {
        NEXT_PUBLIC_APP_URL: "https://os.example.test",
      }),
    ).toBe("https://os.example.test/api/integrations/google/callback");
    expect(() =>
      googleRedirectUri("https://os.example.test", {
        GOOGLE_REDIRECT_URI:
          "http://127.0.0.1:4444/api/integrations/google/callback",
      }),
    ).toThrow();
    expect(() =>
      googleRedirectUri("https://os.example.test", {
        GOOGLE_REDIRECT_URI: "https://os.example.test/other",
      }),
    ).toThrow();
    expect(() =>
      googleRedirectUri("https://os.example.test", {
        GOOGLE_REDIRECT_URI:
          "https://os.example.test/api/integrations/google/callback?extra=1",
      }),
    ).toThrow();
  });
  it("derives web callback from request origin without canonical configuration", () => {
    expect(googleRedirectUri("https://render.example.test", {})).toBe(
      "https://render.example.test/api/integrations/google/callback",
    );
  });
  it("isolates Electron's dynamic loopback port from inherited hosted configuration", () => {
    const env = {
      IRRELEVANT_DESKTOP: "true",
      APP_URL: "http://127.0.0.1:42317",
      NEXT_PUBLIC_APP_URL: "https://os.example.test",
      GOOGLE_REDIRECT_URI:
        "https://os.example.test/api/integrations/google/callback",
    };
    expect(googleRuntime(env)).toBe("desktop");
    expect(googleRedirectUri("http://127.0.0.1:42317", env)).toBe(
      "http://127.0.0.1:42317/api/integrations/google/callback",
    );
    expect(() => googleRedirectUri("https://os.example.test", env)).toThrow(
      "loopback",
    );
  });
  it("resolves the canonical origin per runtime rather than user-agent", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://web.example.test");
    vi.stubEnv("APP_URL", "http://127.0.0.1:3030");
    vi.stubEnv("IRRELEVANT_DESKTOP", "false");
    expect(appOrigin(new Request("https://internal.example.test"))).toBe(
      "https://web.example.test",
    );
    vi.stubEnv("IRRELEVANT_DESKTOP", "true");
    expect(appOrigin(new Request("http://localhost:3030"))).toBe(
      "http://127.0.0.1:3030",
    );
  });
  it("reports disconnected for absent credentials or a different runtime", () => {
    expect(googleHealth(null, identity, "web", true, now).state).toBe(
      "disconnected",
    );
    expect(googleHealth(metadata, identity, "desktop", true, now).state).toBe(
      "disconnected",
    );
    expect(
      googleHealth(metadata, identity, "web", false, now).sender_email,
    ).toBeNull();
  });
  it("requires verified email AND saved name, matching email and postal address", () => {
    for (const value of [
      null,
      { ...identity, sender_name: " " },
      { ...identity, sender_email: "other@example.test" },
      { ...identity, postal_address: "" },
    ])
      expect(googleHealth(metadata, value, "web", true, now).state).toBe(
        "missing_sender_identity",
      );
    expect(
      googleHealth(
        { ...metadata, sender_email: null },
        identity,
        "web",
        true,
        now,
      ).state,
    ).toBe("missing_sender_identity");
  });
  it("reports expired/unverified legacy tokens without treating saved bytes as proof", () => {
    expect(
      googleHealth(
        { ...metadata, token_expires_at: new Date(now).toISOString() },
        identity,
        "web",
        true,
        now,
      ).state,
    ).toBe("token_expired");
    expect(
      googleHealth(
        { ...metadata, last_verified_at: null },
        identity,
        "web",
        true,
        now,
      ).state,
    ).toBe("token_expired");
    expect(
      googleHealth(
        { ...metadata, token_expires_at: "invalid" },
        identity,
        "web",
        true,
        now,
      ).state,
    ).toBe("token_expired");
    expect(googleHealth(metadata, identity, "web", true, now).state).toBe(
      "connected",
    );
  });
});
function configured() {
  vi.stubEnv("GOOGLE_CLIENT_ID", "synthetic-client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "synthetic-secret");
  vi.stubEnv(
    "OAUTH_TOKEN_ENCRYPTION_KEY",
    Buffer.alloc(32, 4).toString("base64"),
  );
  vi.stubEnv("IRRELEVANT_DESKTOP", "false");
  vi.useFakeTimers();
  vi.setSystemTime(now);
}
function fakeDb(expired = false) {
  const tokens = {
    access_token: "synthetic-access",
    refresh_token: "synthetic-refresh",
    expires_at: now + (expired ? -1 : 3600000),
    scopes: GOOGLE_SCOPES,
  };
  let record = {
    ...metadata,
    ciphertext: seal(tokens, `org:user:${credentialKeyId()}`),
    email,
  };
  const rpc = vi.fn(
    async (_: string, { payload }: { payload: Record<string, unknown> }) => {
      if (payload.op === "save")
        record = { ...record, ...payload } as typeof record;
      if (payload.op === "invalidate")
        record.token_expires_at = new Date(0).toISOString();
      return { data: record, error: null };
    },
  );
  const from = vi.fn(() => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: identity, error: null }),
      }),
    }),
  }));
  return { db: { rpc, from } as unknown as Db, rpc, record: () => record };
}
describe("server-only Google health transport", () => {
  it("GET-style status projects safe metadata and never contacts Google", async () => {
    configured();
    const fake = fakeDb();
    const transport = vi.fn();
    vi.stubGlobal("fetch", transport);
    const status = await googleStatus(fake.db, "org");
    expect(status.state).toBe("connected");
    expect(fake.rpc.mock.calls[0][1].payload.op).toBe("status");
    expect(JSON.stringify(status)).not.toMatch(
      /ciphertext|access_token|refresh_token|synthetic-access/,
    );
    expect(transport).not.toHaveBeenCalled();
  });
  it("manual verification checks userinfo, stores verified email and never sends", async () => {
    configured();
    const fake = fakeDb();
    const transport = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ email, email_verified: true })),
      );
    vi.stubGlobal("fetch", transport);
    expect((await verifyConnection(fake.db, "org", "user")).state).toBe(
      "connected",
    );
    expect(transport).toHaveBeenCalledTimes(1);
    expect(transport.mock.calls[0][0]).toBe(
      "https://openidconnect.googleapis.com/v1/userinfo",
    );
    expect(fake.record().last_verified_at).toBe(new Date(now).toISOString());
    expect(
      fake.rpc.mock.calls.some(
        ([, { payload }]) =>
          payload.op === "save" && payload.expected_ciphertext,
      ),
    ).toBe(true);
  });
  it("refreshes with missing scope/refresh-token fields while retaining grants and verifying identity", async () => {
    configured();
    const fake = fakeDb(true);
    const transport = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "synthetic-renewed",
            expires_in: 3600,
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ email, email_verified: true })),
      );
    vi.stubGlobal("fetch", transport);
    expect((await verifyConnection(fake.db, "org", "user")).state).toBe(
      "connected",
    );
    const saved = unseal<{ refresh_token: string; scopes: string[] }>(
      fake.record().ciphertext,
      `org:user:${credentialKeyId()}`,
    );
    expect(saved.refresh_token).toBe("synthetic-refresh");
    expect(saved.scopes).toEqual(GOOGLE_SCOPES);
    expect(transport.mock.calls.map(([url]) => url)).toEqual([
      "https://oauth2.googleapis.com/token",
      "https://openidconnect.googleapis.com/v1/userinfo",
    ]);
  });
  it("invalidates a rejected token but does not invalidate transient provider failures", async () => {
    configured();
    const fake = fakeDb();
    const transport = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 401 }));
    vi.stubGlobal("fetch", transport);
    await expect(verifyConnection(fake.db, "org", "user")).rejects.toThrow(
      "401",
    );
    expect((await googleStatus(fake.db, "org")).state).toBe("token_expired");
    expect(transport).toHaveBeenCalledTimes(1);
    const second = fakeDb();
    transport.mockResolvedValue(new Response("{}", { status: 503 }));
    await expect(verifyConnection(second.db, "org", "user")).rejects.toThrow(
      "503",
    );
    expect(
      second.rpc.mock.calls.some(
        ([, { payload }]) => payload.op === "invalidate",
      ),
    ).toBe(false);
  });
});
