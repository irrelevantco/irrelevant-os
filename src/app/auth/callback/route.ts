import { appOrigin } from "@/lib/acquisition/origin";
import { cookies } from "next/headers";
import { safeNext } from "@/lib/models/links";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (
    code &&
    process.env.IRRELEVANT_DESKTOP === "true" &&
    request.nextUrl.searchParams.get("desktop") !== "1"
  ) {
    const target = `irrelevant-os://auth/callback?code=${encodeURIComponent(code)}`;
    return new Response(
      `<!doctype html><meta name="viewport" content="width=device-width"><title>Return to iRRELEVANT OS</title><a style="display:inline-flex;min-height:48px;align-items:center;font:18px system-ui" href="${target}">Open Windows app to finish sign-in</a>`,
      {
        headers: {
          "Content-Type": "text/html",
          "Cache-Control": "no-store",
          "Referrer-Policy": "strict-origin",
        },
      },
    );
  }
  if (code) {
    const db = await createClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(
          safeNext((await cookies()).get("ir_auth_next")?.value),
          request.url,
        ),
      );
  }
  return NextResponse.redirect(
    new URL("/login?error=confirmation", appOrigin(request)),
  );
}
