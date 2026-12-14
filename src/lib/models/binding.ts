import "server-only";
import { cookies } from "next/headers";
import { readGrant } from "./links";
export async function assertConnectionOrganization(org: string, user: string) {
  const cookie = (await cookies()).get("ir_connect_grant")?.value,
    key =
      process.env.MODEL_CONNECTION_ENCRYPTION_KEY ||
      process.env.OAUTH_TOKEN_ENCRYPTION_KEY;
  const grant = cookie && key ? readGrant(cookie, key) : null;
  if (grant && grant.user === user && grant.org !== org)
    throw Error(
      "This connection was approved for another workspace. Switch back to its organization before connecting.",
    );
}
