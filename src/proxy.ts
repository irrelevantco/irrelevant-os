import { portalCallback } from "./lib/neon/callback";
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
      return portalCallback(request, async (callback) => {
        const { ready } = await import("./lib/neon/readiness");
        if (!(await ready())) throw Error("Unavailable");
        const { neonAuth } = await import("./lib/neon/auth");
        return neonAuth().middleware({ publicRoutes: ["/portal"] })(callback);
      });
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
