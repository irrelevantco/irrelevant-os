import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "./lib/supabase/config";
export async function proxy(request: NextRequest) {
  if (
    request.nextUrl.pathname === "/neon" &&
    process.env.WEBSITE_STAGE === "preview" &&
    request.nextUrl.search
  ) {
    const { neonAuth } = await import("./lib/neon/auth");
    return neonAuth().middleware({ publicRoutes: ["/neon"] })(request);
  }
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
  matcher: ["/neon", "/dashboard/:path*", "/onboarding", "/login", "/signup"],
};
