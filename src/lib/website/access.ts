import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
// Only the Auth admin can set app_metadata. User-editable metadata is ignored.
export async function portalAccess(
  db: SupabaseClient<Database>,
  user?: User | null,
) {
  if (user?.app_metadata?.portal_invited !== true) return null;
  const { data, error } = await db.rpc("portal_access");
  return !error && data === true;
}
