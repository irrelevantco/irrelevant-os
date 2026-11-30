import { requireContext } from "@/lib/context";
import { supabaseConfig } from "@/lib/supabase/config";
import { desktopConnectionFile } from "@/lib/desktop-connection";

export async function GET() {
  const { user, role } = await requireContext();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (role !== "owner")
    return Response.json(
      { error: "Workspace owner access required." },
      { status: 403, headers },
    );
  const config = supabaseConfig();
  try {
    return Response.json(
      desktopConnectionFile(config.url, config.key, user.email),
      {
        headers: {
          ...headers,
          "Content-Disposition":
            'attachment; filename="irrelevant-desktop-connection.json"',
        },
      },
    );
  } catch {
    return Response.json(
      {
        error:
          "A safe public desktop connection could not be prepared. Check the server's Supabase publishable configuration.",
      },
      { status: 503, headers },
    );
  }
}
