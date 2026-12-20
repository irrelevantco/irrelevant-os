import postgres from "postgres";

export function previewOnly(env = process.env) {
  return (
    env.WEBSITE_STAGE === "preview" &&
    env.IRRELEVANT_DESKTOP !== "true" &&
    (!env.RENDER || env.IS_PULL_REQUEST === "true") &&
    !env.SUPABASE_URL &&
    !env.NEXT_PUBLIC_SUPABASE_URL
  );
}

export function connection(env = process.env) {
  if (!previewOnly(env) || !env.NEON_DATABASE_URL)
    throw Error("Preview required");
  const u = new URL(env.NEON_DATABASE_URL);
  if (
    !["postgresql:", "postgres:"].includes(u.protocol) ||
    !/^ep-[a-z0-9-]+-pooler\.[a-z0-9.-]+\.neon\.tech$/.test(u.hostname) ||
    u.pathname !== "/irrelevant_os_staging" ||
    !u.username ||
    !u.password ||
    (u.port && u.port !== "5432")
  )
    throw Error("Check pooled Neon staging target");
  // Ignore connection parameters that could override TLS, the role or host.
  u.search = "";
  return u.toString();
}

let pool: ReturnType<typeof postgres> | undefined;
export function database() {
  const uri = connection();
  return (pool ??= postgres(uri, {
    ssl: { rejectUnauthorized: true },
    prepare: false,
    max: 3,
    idle_timeout: 10,
    connect_timeout: 15,
    onnotice: () => {},
  }));
}

export async function asUser<T>(
  tx: postgres.TransactionSql,
  id: string,
  session: string,
  run: () => Promise<T>,
) {
  await tx.unsafe("set local role authenticated");
  await tx`select set_config('request.jwt.claim.sub',${id},true),
    set_config('request.jwt.claims',${JSON.stringify({ sub: id, session_id: session, role: "authenticated" })},true)`;
  const [role] =
    await tx`select current_user as name,rolsuper,rolbypassrls from pg_roles where rolname=current_user`;
  if (role.name !== "authenticated" || role.rolsuper || role.rolbypassrls)
    throw Error("Unsafe role");
  return run();
}
