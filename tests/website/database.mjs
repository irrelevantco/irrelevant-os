import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create schema auth; create schema extensions;create role anon;create role authenticated;create role service_role bypassrls;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_app_meta_data jsonb default '{}',raw_user_meta_data jsonb default '{}',created_at timestamptz default now());
create table auth.sessions(id uuid primary key,user_id uuid, created_at timestamptz,updated_at timestamptz,user_agent text, ip inet);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
grant usage on schema auth to authenticated;`);
const dir = "supabase/migrations/";
for (const f of readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()) {
  try {
    await db.exec(readFileSync(dir + f, "utf8"));
  } catch (e) {
    throw new Error(f + ": " + e.message);
  }
}
console.log(
  "Applied",
  readdirSync(dir).filter((f) => f.endsWith(".sql")).length,
);
export { db };
