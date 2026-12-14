import { supabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { appOrigin } from "@/lib/acquisition/origin";
import { safeNext } from "@/lib/models/links";
import { cookies } from "next/headers";
export async function POST(r: Request) {
  if (r.headers.get("origin") !== appOrigin(r))
    return new Response("Invalid origin", { status: 403 });
  try {
    const { url, key } = supabaseConfig();
    if (!url || !key) throw Error();
    const settings = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(5000),
      redirect: "error",
      cache: "no-store",
    });
    if (!settings.ok || !(await settings.json()).external?.google)
      throw Error();
  } catch {
    return r.headers.get("accept") === "application/json"
      ? Response.json(
          {
            error:
              "Google app sign-in is not configured. Use an email link or password.",
          },
          { status: 409 },
        )
      : Response.redirect(`${appOrigin(r)}/login?error=google`, 303);
  }
  const form = await r.formData(),
    next = safeNext(form.get("next")),
    db = await createClient();
  (await cookies()).set("ir_auth_next", next, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${appOrigin(r)}/auth/callback`,
      skipBrowserRedirect: true,
    },
  });
  if (error || !data.url)
    return Response.redirect(`${appOrigin(r)}/login?error=google`, 303);
  if (r.headers.get("accept") === "application/json")
    return Response.json(
      { url: data.url },
      { headers: { "Cache-Control": "no-store" } },
    );
  return Response.redirect(data.url, 303);
}
