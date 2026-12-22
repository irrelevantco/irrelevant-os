import {
  previewWorkspace,
  previewPath,
  previewOrigin,
} from "./lib/neon/preview";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "./lib/supabase/config";
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (previewWorkspace()) {
    const origin =
      process.env.RENDER_EXTERNAL_URL === previewOrigin ||
      request.headers.get("host") === new URL(previewOrigin).host
        ? previewOrigin
        : request.nextUrl.origin;
    const away = (location: string) =>
      NextResponse.redirect(new URL(location, origin), {
        status: 303,
        headers: { "Cache-Control": "private, no-store" },
      });
    if (path !== "/portal") return away(previewPath(path));
    if (request.nextUrl.searchParams.has("neon_auth_session_verifier")) {
      try {
        const { ready } = await import("./lib/neon/readiness");
        const { neonAuth } = await import("./lib/neon/auth");
        if (await ready()) {
          const result = await neonAuth().middleware({
            publicRoutes: ["/portal"],
          })(request);
          const destination = result.headers.get("location");
          if (destination && !new URL(destination).searchParams.has("error")) {
            // Keep the session cookies and drop the verifier and any proxy-internal host.
            result.headers.set("Location", previewOrigin + "/portal");
            result.headers.set("Cache-Control", "private, no-store");
            return result;
          }
          return away("/portal?issue=1");
        }
      } catch {
        /* Strip the verifier even when the service is unavailable. */
      }
      return away("/portal");
    }
    return NextResponse.next({
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  if (
    ["/setup", "/operator", "/auth/", "/connect/"].some((prefix) =>
      path.startsWith(prefix),
    )
  )
    return NextResponse.next();
  let response = NextResponse.next({ request });
  const { url, key } = supabaseConfig();
  if (!url || !key) return response;
  const supabase = createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (changes) => {
        changes.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        changes.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });
  await supabase.auth.getUser();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/setup",
    "/operator",
    "/auth/:path*",
    "/connect/:path*",
    "/neon",
    "/portal",
    "/dashboard/:path*",
    "/onboarding",
    "/login",
    "/signup",
  ],
};
