import { createHmac, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  NEON_AUTH_SESSION_COOKIE_NAME as sessionName,
  NEON_AUTH_SESSION_CHALLENGE_COOKIE_NAME,
  parseSetCookies,
} from "@neon/auth/server";
import { z } from "zod";
import { neonAuth } from "./auth";
import { views } from "./navigation";
import { cards } from "./command";
import { previewOrigin } from "./preview";

const pending = "__Host-portal-return";
const challenges = [
  NEON_AUTH_SESSION_CHALLENGE_COOKIE_NAME,
  "__Secure-neon-auth.session_challange",
];
const attributes = {
  secure: true,
  httpOnly: true,
  path: "/",
  sameSite: "lax",
} as const;
const ttl = 15 * 60;
const callbackURL = previewOrigin + "/portal/return";
const verifier = "neon_auth_session_verifier";
const identity = z.object({
  id: z.string().min(1),
  email: z.email().toLowerCase(),
  emailVerified: z.literal(true),
});

export function portalRedirect(query: string) {
  return NextResponse.redirect(new URL("/portal" + query, previewOrigin), {
    status: 303,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function proof(email: string, nonce: string) {
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!secret) throw Error("Unavailable");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["portal-return", nonce, email]))
    .digest("base64url");
}

function providerCookies(response: Response) {
  return response.headers.getSetCookie().flatMap(parseSetCookies);
}

// The browser proof binds the initiating POST to the verified email. It cannot
// authenticate anyone by itself. Only Neon can issue the session.
function returnParams(view: string, card: string, step: string) {
  const params = new URLSearchParams();
  if (views.some((v) => v === view && v !== "unavailable"))
    params.set("view", view);
  if (cards.some((v) => v === card)) params.set("card", card);
  if (/^[1-3]$/.test(step)) params.set("step", step);
  return params.toString();
}
export async function startSignIn(
  email: string,
  approved: boolean,
  view = "",
  card = "",
  step = "",
) {
  const path = returnParams(view, card, step);
  const response = portalRedirect("?requested=1" + (path ? "&" + path : ""));
  const nonce =
    randomUUID() + (path ? "_" + Buffer.from(path).toString("base64url") : "");
  response.cookies.set(pending, nonce + "." + proof(email, nonce), {
    ...attributes,
    maxAge: ttl,
  });
  if (!approved) return response;
  const upstream = await neonAuth()
    .handler()
    .POST(
      new Request(previewOrigin + "/portal/sign-in", {
        method: "POST",
        headers: { origin: previewOrigin, "content-type": "application/json" },
        body: JSON.stringify({ email, callbackURL }),
      }),
      { params: Promise.resolve({ path: ["sign-in", "magic-link"] }) },
    );
  if (!upstream.ok) throw Error("Unavailable");
  // Forward provider challenges when issued, with no upstream Domain or narrow path.
  const issued = providerCookies(upstream).filter((c) =>
    challenges.includes(c.name),
  );
  for (const c of issued)
    response.cookies.set(c.name, c.value, {
      ...attributes,
      maxAge: c.maxAge ?? ttl,
    });
  console.info(
    "Portal request",
    issued.length ? "challenge issued" : "no provider challenge",
  );
  return response;
}

async function getSession(headers: Headers, url: URL) {
  headers.set("origin", previewOrigin);
  url.searchParams.set("disableCookieCache", "true");
  return neonAuth()
    .handler()
    .GET(new Request(url, { headers, cache: "no-store" }), {
      params: Promise.resolve({ path: ["get-session"] }),
    });
}

export async function verifiedUser(cookie: string) {
  if (!cookie) return null;
  const result = await getSession(
    new Headers({ cookie: sessionName + "=" + encodeURIComponent(cookie) }),
    new URL(callbackURL),
  );
  if (!result.ok) throw Error("Session unavailable");
  const data = await result.json();
  if (!data) return null;
  return identity.parse(data.user);
}

export async function portalCallback(request: NextRequest) {
  function fail(
    reason:
      | "browser"
      | "rejected"
      | "missing"
      | "persistence"
      | "identity"
      | "unavailable",
  ) {
    console.info("Portal return failed", reason);
    return portalRedirect("?issue=" + reason);
  }
  const values = request.nextUrl.searchParams.getAll(verifier);
  if (
    request.method !== "GET" ||
    (request.headers.get("host") ?? request.nextUrl.host) !==
      new URL(previewOrigin).host ||
    values.length !== 1 ||
    !values[0]
  )
    return fail("rejected");
  const intent = request.cookies.get(pending)?.value;
  if (!intent) return fail("browser");
  const [nonce, signature] = intent.split(".");
  if (!nonce || !signature) return fail("browser");
  // Use the SDK's fixed get-session endpoint. Its OAuth middleware skips
  // verification entirely if a magic link has no OAuth challenge cookie.
  const url = new URL(callbackURL);
  url.searchParams.set(verifier, values[0]);
  const headers = new Headers();
  const challengeCookies = challenges.flatMap((name) => {
    const cookie = request.cookies.get(name);
    return cookie ? [name + "=" + encodeURIComponent(cookie.value)] : [];
  });
  if (challengeCookies.length)
    headers.set("cookie", challengeCookies.join("; "));
  try {
    const exchange = await getSession(headers, url);
    if (!exchange.ok) return fail("rejected");
    const issued = providerCookies(exchange).find(
      (c) => c.name === sessionName && c.value && c.maxAge !== 0,
    );
    if (!issued) return fail("missing");
    // Validate independently using only the new session, never an existing browser login.
    const user = await verifiedUser(issued.value);
    if (!user) return fail("persistence");
    if (signature !== proof(user.email, nonce)) return fail("identity");
    const encoded = nonce.slice(36);
    const requested = new URLSearchParams(
      encoded.startsWith("_")
        ? Buffer.from(encoded.slice(1), "base64url").toString()
        : "",
    );
    const path = returnParams(
      requested.get("view") ?? "",
      requested.get("card") ?? "",
      requested.get("step") ?? "",
    );
    const response = portalRedirect("?signedIn=1" + (path ? "&" + path : ""));
    response.cookies.set(sessionName, issued.value, {
      ...attributes,
      maxAge: issued.maxAge,
      expires: issued.expires,
    });
    for (const name of [pending, ...challenges])
      response.cookies.set(name, "", { ...attributes, maxAge: 0 });
    console.info("Portal return verified");
    return response;
  } catch {
    return fail("unavailable");
  }
}
