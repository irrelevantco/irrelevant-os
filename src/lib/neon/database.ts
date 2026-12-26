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

export class NeonConfigurationError extends Error {}

function stagingTarget(
  env: NodeJS.ProcessEnv,
  purpose: "runtime" | "migration",
) {
  const pooled = purpose === "runtime";
  const key = pooled ? "NEON_DATABASE_URL" : "NEON_DIRECT_DATABASE_URL";
  const value = env[key];
  if (!value)
    throw new NeonConfigurationError(key + " is required for " + purpose);
  if (!previewOnly(env))
    throw new NeonConfigurationError("Isolated preview required");
  // Never propagate a URL parser error containing the supplied credentials.
  const invalid = new NeonConfigurationError(
    key +
      " must target neondb on a " +
      (pooled ? "pooled" : "direct (unpooled)") +
      " Neon endpoint",
  );
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    throw invalid;
  }
  if (
    !["postgresql:", "postgres:"].includes(u.protocol) ||
    !/^ep-[a-z0-9-]+(?:\.[a-z0-9-]+)+\.neon\.tech$/.test(u.hostname) ||
    u.hostname.split(".")[0].endsWith("-pooler") !== pooled ||
    u.pathname !== "/neondb" ||
    !u.username ||
    !u.password ||
    (u.port && u.port !== "5432")
  )
    throw invalid;
  // Ignore connection parameters that could override TLS, the role or host.
  u.search = "";
  u.hash = "";
  return u.toString();
}

export function connection(env = process.env) {
  return stagingTarget(env, "runtime");
}

export function migrationConnection(env = process.env) {
  return stagingTarget(env, "migration");
}

function client(uri: string, max: number) {
  return postgres(uri, {
    ssl: { rejectUnauthorized: true },
    prepare: false,
    max,
    idle_timeout: 10,
    connect_timeout: 15,
    onnotice: () => {},
  });
}

let pool: ReturnType<typeof postgres> | undefined;
export function database() {
  const uri = connection();
  return (pool ??= client(uri, 3));
}

export function migrationDatabase() {
  return client(migrationConnection(), 1);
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
