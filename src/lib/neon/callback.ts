import { NextRequest, NextResponse } from "next/server";
import { previewOrigin } from "./preview";

// Auth uses Origin, then Referer, then the request URL for the verifier exchange.
// Render's internal URL and a mail reader's referring site are not the portal.
export async function portalCallback(
  request: NextRequest,
  exchange: (request: NextRequest) => Promise<Response>,
) {
  const destination = new URL("/portal", previewOrigin);
  const finish = (
    status: "complete" | "browser" | "rejected" | "unavailable",
    result?: Response,
  ) => {
    console.info("Portal sign-in return", status);
    if (status !== "complete") destination.searchParams.set("issue", status);
    const redirect = NextResponse.redirect(destination, {
      status: 303,
      headers: {
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
    for (const cookie of result?.headers.getSetCookie() ?? [])
      redirect.headers.append("Set-Cookie", cookie);
    return redirect;
  };
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const verifiers = request.nextUrl.searchParams.getAll(
    "neon_auth_session_verifier",
  );
  if (
    request.method !== "GET" ||
    host !== destination.host ||
    verifiers.length !== 1 ||
    !verifiers[0]
  )
    return finish("rejected");
  if (
    !request.cookies.has("__Secure-neon-auth.session_challenge") &&
    !request.cookies.has("__Secure-neon-auth.session_challange")
  )
    return finish("browser");
  const callback = new URL(destination);
  callback.searchParams.set("neon_auth_session_verifier", verifiers[0]);
  const headers = new Headers(request.headers);
  headers.set("origin", previewOrigin);
  headers.delete("referer");
  try {
    const result = await exchange(new NextRequest(callback, { headers }));
    const location = result.headers.get("location");
    if (!location || new URL(location, previewOrigin).searchParams.has("error"))
      return finish("rejected");
    return finish("complete", result);
  } catch {
    return finish("unavailable");
  }
}
