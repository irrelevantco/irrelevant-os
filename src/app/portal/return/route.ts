import type { NextRequest } from "next/server";
import { portalCallback, portalRedirect } from "@/lib/neon/callback";
import { ready } from "@/lib/neon/readiness";
export async function GET(request: NextRequest) {
  if (!(await ready().catch(() => false)))
    return portalRedirect("?issue=unavailable");
  return portalCallback(request);
}
