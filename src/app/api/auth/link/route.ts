import { createClient } from "@/lib/supabase/server";
import { appOrigin } from "@/lib/acquisition/origin";
import { publicAppURL, safeNext } from "@/lib/models/links";
import { readDispatchJSON } from "@/lib/acquisition/dispatch-http";
import { z } from "zod";
export async function POST(r: Request) {
  if (r.headers.get("origin") !== appOrigin(r))
    return new Response("Invalid origin", { status: 403 });
  try {
    const v = z
        .object({
          email: z.email().max(254).optional(),
          next: z.string().max(200).optional(),
        })
        .strict()
        .parse(await readDispatchJSON(r)),
      db = await createClient(),
      user = (await db.auth.getUser()).data.user;
    const email = user?.email || v.email;
    if (!email) throw Error("Enter your account email");
    const redirect = new URL("/auth/confirm", publicAppURL());
    redirect.searchParams.set("next", safeNext(v.next));
    const { error } = await db.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: redirect.href },
    });
    if (error)
      throw Error(
        "Email could not be requested. Wait a minute and check email-link setup.",
      );
    return Response.json(
      {
        message:
          "If this account is eligible, a single-use sign-in email is on its way. Open it on the device you want to use.",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "Unable to request a sign-in link. Check your email, wait a minute and try again.",
      },
      { status: 400 },
    );
  }
}
