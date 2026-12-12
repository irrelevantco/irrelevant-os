import { APP_VERSION } from "../../../lib/version";
/** Compatibility discovery only; this public marker is never authorization. */
export function GET() {
  return Response.json(
    {
      application: "irrelevant-os",
      protocol: 1,
      dashboard: "/dashboard",
      version: APP_VERSION,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
