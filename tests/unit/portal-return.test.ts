import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { portalCallback } from "../../src/lib/neon/callback";
import { previewOrigin } from "../../src/lib/neon/preview";
import { transactionalEmail } from "../../src/lib/website/transactional-email";

afterEach(() => vi.restoreAllMocks());

function callbackRequest(challenge = true, host = new URL(previewOrigin).host) {
  return new NextRequest(
    "http://localhost:3000/portal?neon_auth_session_verifier=placeholder&issue=1",
    {
      headers: {
        host,
        referer: "https://mail.example.invalid/",
        ...(challenge
          ? { cookie: "__Secure-neon-auth.session_challenge=placeholder" }
          : {}),
      },
    },
  );
}

it("uses only the approved return origin and keeps both SDK cookies on a clean redirect", async () => {
  const response = await portalCallback(callbackRequest(), async (req) => {
    expect(req.nextUrl.origin).toBe(previewOrigin);
    expect(req.headers.get("origin")).toBe(previewOrigin);
    expect(req.headers.has("referer")).toBe(false);
    expect(req.nextUrl.searchParams.has("issue")).toBe(false);
    expect(req.cookies.has("__Secure-neon-auth.session_challenge")).toBe(true);
    const h = new Headers({ location: previewOrigin + "/portal" });
    h.append("set-cookie", "first=placeholder; Secure; HttpOnly");
    h.append("set-cookie", "second=placeholder; Secure; HttpOnly");
    return new Response(null, { status: 307, headers: h });
  });
  expect(response.headers.get("location")).toBe(previewOrigin + "/portal");
  expect(response.headers.getSetCookie()).toHaveLength(2);
  expect(response.headers.get("cache-control")).toContain("no-store");
});
it("refuses an unrelated host or a return without the initiating browser", async () => {
  const exchange = vi.fn();
  const missing = await portalCallback(callbackRequest(false), exchange);
  const wrong = await portalCallback(
    callbackRequest(true, "wrong.invalid"),
    exchange,
  );
  expect(exchange).not.toHaveBeenCalled();
  expect(missing.headers.get("location")).toBe(
    previewOrigin + "/portal?issue=browser",
  );
  expect(wrong.headers.get("location")).toBe(
    previewOrigin + "/portal?issue=rejected",
  );
});
it("strips failed return parameters and does not issue a session", async () => {
  const r = await portalCallback(
    callbackRequest(),
    async () =>
      new Response(null, {
        status: 307,
        headers: { location: previewOrigin + "/portal?error=invalid" },
      }),
  );
  expect(r.headers.get("location")).toBe(
    previewOrigin + "/portal?issue=rejected",
  );
  expect(r.headers.has("set-cookie")).toBe(false);
});
it("brands both mail formats with no-reply support and escapes submitted content", () => {
  for (const invite of [true, false]) {
    const mail = transactionalEmail(
      ["<img src=x>", previewOrigin + "/portal"],
      invite,
    );
    for (const part of [mail.text, mail.html]) {
      expect(part).toContain("iRRELEVANT CO.");
      expect(part).toContain("Replies aren’t monitored");
      expect(part).toContain("/spotlight/index.html#contact");
    }
    expect(mail.html).not.toContain("<img");
    expect(mail.html.includes('href="' + previewOrigin + '/portal"')).toBe(
      invite,
    );
  }
});
