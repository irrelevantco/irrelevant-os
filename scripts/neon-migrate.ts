import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import {
  migrationDatabase,
  NeonConfigurationError,
} from "../src/lib/neon/database";
const dir = "supabase/migrations/";
const files = readdirSync(dir)
  .filter((n) => n.endsWith(".sql"))
  .sort();
let step = "preflight";
async function migrate() {
  if (files.length !== 37 || process.argv[2] !== "--apply") throw Error();
  const db = migrationDatabase();
  try {
    for (const name of ["compat.sql", ...files]) {
      await db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(19122026)`;
        const [meta] =
          await tx`select current_setting('server_version_num')::int as version,to_regclass('public.organizations') as existing,to_regclass('auth.preview_history') as ledger`;
        if (meta.version < 160000 || (!meta.ledger && meta.existing))
          throw Error();

        step = name;
        const raw = readFileSync(
          (name === "compat.sql" ? "scripts/neon/" : dir) + name,
          "utf8",
        );
        const hash = createHash("sha256").update(raw).digest("hex");
        if (meta.ledger) {
          const [previous] =
            await tx`select digest from auth.preview_history where filename=${name}`;
          if (previous && previous.digest !== hash) throw Error();
          if (previous) return;
        }
        // Each source file has one outer transaction. Commit enum changes before later files reference them.
        const body =
          name === "compat.sql"
            ? raw
            : raw.replace(/^begin;\s*$/im, "").replace(/^commit;\s*$/im, "");
        if (/^\s*(begin|commit|rollback);\s*$/im.test(body)) throw Error();
        await tx.unsafe(body).simple();
        if (name === "compat.sql")
          await tx.unsafe(
            "create table auth.preview_history(filename text primary key,digest text not null)",
          );
        await tx`insert into auth.preview_history values(${name},${hash})`;
      });
    }
    console.log("Verified 37 migrations and the Neon compatibility schema");
  } finally {
    await db.end();
  }
}
migrate().catch((e) => {
  console.error(
    "Neon migration stopped at",
    step,
    e instanceof NeonConfigurationError
      ? e.message
      : /^[A-Z0-9]{5}$/.test(e.code)
        ? e.code
        : "Preflight or SQL failure",
  );
  process.exitCode = 1;
});
