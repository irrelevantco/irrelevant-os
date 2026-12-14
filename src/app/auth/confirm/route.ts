import { appOrigin } from "@/lib/acquisition/origin";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/models/links";
import { NextResponse, NextRequest } from "next/server";
export async function GET(r: NextRequest) {
  // Email scanners must not consume the one-use token on GET. The confirmation
  // page submits the token only after the user taps the button.
  const token = r.nextUrl.searchParams.get("token_hash"),
    next = safeNext(r.nextUrl.searchParams.get("next"));
  if (!token || !/^[a-f0-9]{40,128}$/i.test(token))
    return NextResponse.redirect(
      new URL("/login?error=confirmation", appOrigin(r)),
    );
  const html = `<!doctype html><meta name="viewport" content="width=device-width"><title>Sign in to iRRELEVANT OS</title><body style="background:#0d0f0e;color:white;font:16px system-ui;padding:32px"><h1>Continue to your workspace.</h1><p>This signs in on the device you are using now.</p><form method="post"><input type="hidden" name="token_hash" value="${token}"><input type="hidden" name="next" value="${next}"><button style="min-height:48px;background:#d4f34a;border:0;border-radius:16px;padding:12px 24px;font:inherit">Sign in &amp; continue</button></form><p><a style="color:#d4f34a;display:inline-flex;min-height:48px;align-items:center" href="irrelevant-os://auth/confirm?token_hash=${token}&amp;next=${encodeURIComponent(next)}">Open Windows app instead</a></p></body>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "strict-origin",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}
export async function POST(r: NextRequest) {
  if (r.headers.get("origin") !== appOrigin(r))
    return new Response("Invalid origin", { status: 403 });
  const form = await r.formData(),
    token = form.get("token_hash");
  if (typeof token !== "string" || !/^[a-f0-9]{40,128}$/i.test(token))
    return new Response("Invalid link", { status: 400 });
  const db = await createClient();
  const { error } = await db.auth.verifyOtp({
    token_hash: token,
    type: "email",
  });
  return NextResponse.redirect(
    new URL(
      error ? "/login?error=confirmation" : safeNext(form.get("next")),
      appOrigin(r),
    ),
    303,
  );
}
