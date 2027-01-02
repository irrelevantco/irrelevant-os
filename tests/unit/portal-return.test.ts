import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  portalCallback,
  startSignIn,
  verifiedUser,
} from "../../src/lib/neon/callback";
import { previewOrigin } from "../../src/lib/neon/preview";
import { transactionalEmail } from "../../src/lib/website/transactional-email";
import { NEON_AUTH_SESSION_COOKIE_NAME as session } from "@neon/auth/server";

const address = "invited@example.invalid";
const pending = "__Host-portal-return";
const verifier = "neon_auth_session_verifier";
const responseUser = { id: "local", email: address, emailVerified: true };
const mock = vi.fn();
beforeEach(() => {
  vi.stubEnv("WEBSITE_STAGE", "preview")
    .stubEnv("RENDER", "")
    .stubEnv("SUPABASE_URL", "")
    .stubEnv("NEXT_PUBLIC_SUPABASE_URL", "")
    .stubEnv("NEON_AUTH_BASE_URL", "https://example.neon.tech/auth")
    .stubEnv("NEON_AUTH_COOKIE_SECRET", "z".repeat(40));
  vi.stubGlobal("fetch", mock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  mock.mockReset();
});
function callbackRequest(cookie = "", host = new URL(previewOrigin).host) {
  return new NextRequest(
    previewOrigin + "/portal/return?" + verifier + "=placeholder",
    { headers: { host, cookie, referer: "https://mail.example.invalid/" } },
  );
}
function provider(email = address, challenge = false) {
  mock.mockImplementation(async (input: string, options: RequestInit) => {
    const url = new URL(input);
    if (url.pathname.endsWith("/sign-in/magic-link")) {
      expect(JSON.parse(String(options.body)).callbackURL).toBe(
        previewOrigin + "/portal/return",
      );
      const headers = new Headers();
      if (challenge)
        headers.append(
          "set-cookie",
          "__Secure-neon-auth.session_challenge=placeholder; Path=/auth; Secure; HttpOnly",
        );
      return Response.json({ status: true }, { headers });
    }
    const headers = new Headers(options.headers);
    if (url.searchParams.has(verifier)) {
      if (headers.get("origin") !== previewOrigin || headers.has("referer"))
        return new Response(null, { status: 403 });
      if (challenge && !headers.get("cookie")?.includes("session_challenge"))
        return new Response(null, { status: 403 });
      return Response.json(
        {},
        {
          headers: {
            "set-cookie":
              session +
              "=placeholder; Path=/auth; Domain=example.neon.tech; Secure; HttpOnly; Max-Age=300",
          },
        },
      );
    }
    if (!headers.get("cookie")?.includes(session + "=placeholder"))
      return Response.json(null);
    return Response.json({
      user: { ...responseUser, email },
      session: { expiresAt: new Date(Date.now() + 300000).toISOString() },
    });
  });
}
it.each([false, true])(
  "exchanges through the SDK and persists a verified session (provider challenge %s)",
  async (challenge) => {
    provider(address, challenge);
    const start = await startSignIn(
      address,
      true,
      ...(challenge
        ? ["leads", "workflows", "2"]
        : ["//elsewhere.invalid", "unknown", "55"]),
    );
    const intent = start.cookies.get(pending)!;
    expect(intent).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    expect(intent.domain).toBeUndefined();
    const cookie = start.cookies
      .getAll()
      .map((c) => c.name + "=" + c.value)
      .join("; ");
    const response = await portalCallback(callbackRequest(cookie));
    expect(response.headers.get("location")).toBe(
      previewOrigin +
        "/portal?signedIn=1" +
        (challenge ? "&view=leads&card=workflows&step=2" : ""),
    );
    const issued = response.cookies.get(session)!;
    expect(issued).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    expect(issued.domain).toBeUndefined();
    expect(await verifiedUser(issued.value)).toEqual(responseUser);
    expect(response.cookies.get(pending)?.maxAge).toBe(0);
  },
);
it("rejects missing browser state or unrelated host before contacting Auth", async () => {
  for (const req of [callbackRequest(), callbackRequest("", "wrong.invalid")]) {
    const result = await portalCallback(req);
    expect(result.cookies.has(session)).toBe(false);
    expect(result.headers.get("location")).not.toContain(verifier);
  }
  expect(mock).not.toHaveBeenCalled();
});
it("does not send to unapproved recipients", async () => {
  await startSignIn(address, false);
  expect(mock).not.toHaveBeenCalled();
});
it("refuses a fresh session that does not match the initiating mailbox", async () => {
  provider("other@example.invalid");
  const start = await startSignIn(address, true);
  const response = await portalCallback(
    callbackRequest(pending + "=" + start.cookies.get(pending)!.value),
  );
  expect(response.cookies.has(session)).toBe(false);
  expect(response.headers.get("location")).toBe(
    previewOrigin + "/portal?issue=identity",
  );
});
it("never accepts an existing session in place of a failed exchange", async () => {
  const start = await startSignIn(address, false);
  mock.mockResolvedValue(Response.json(null));
  const result = await portalCallback(
    callbackRequest(
      pending +
        "=" +
        start.cookies.get(pending)!.value +
        "; " +
        session +
        "=previous",
    ),
  );
  expect(result.cookies.has(session)).toBe(false);
  expect(result.headers.get("location")).toBe(
    previewOrigin + "/portal?issue=missing",
  );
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
      expect(part).toContain("contact.irrelevantcollective@gmail.com");
      expect(part).toContain("(814) 504-7100");
      expect(part).toContain("@irrelevantcollective");
    }
    expect(mail.html).not.toContain("<img");
    expect(mail.html.includes('href="' + previewOrigin + '/portal"')).toBe(
      invite,
    );
  }
});
