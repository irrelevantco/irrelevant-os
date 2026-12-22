import { type NextRequest } from "next/server";
import { z } from "zod";
import { previewOrigin } from "@/lib/neon/preview";
import { database } from "@/lib/neon/database";
import { ready } from "@/lib/neon/readiness";
import { portalRedirect, startSignIn } from "@/lib/neon/callback";

export async function POST(request: NextRequest) {
  if (
    request.headers.get("origin") !== previewOrigin ||
    request.headers.get("host") !== new URL(previewOrigin).host
  )
    return new Response(null, { status: 403 });
  try {
    if (!(await ready())) return new Response(null, { status: 404 });
    const form = await request.formData();
    const email = z
      .email()
      .parse(String(form.get("email")).trim().toLowerCase());
    const approved =
      await database()`select 1 from auth.preview_invites i left join private.portal_plans p on p.user_id=i.account where i.email=${email} and
      ((i.account is null and i.expires_at>now()) or (p.user_id is not null and (p.expires_at is null or p.expires_at>now())))`;
    return await startSignIn(
      email,
      approved.length === 1,
      String(form.get("view") ?? ""),
      String(form.get("card") ?? ""),
      String(form.get("step") ?? ""),
    );
  } catch {
    return portalRedirect("?issue=request");
  }
}
