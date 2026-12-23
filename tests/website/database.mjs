import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(readFileSync("scripts/neon/compat.sql", "utf8"));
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
await db.exec(
  readFileSync("scripts/neon/website-resume.sql", "utf8").replace(
    /do \$\$begin[\s\S]*?end\$\$;/,
    "",
  ),
);
console.log(
  "Applied",
  readdirSync(dir).filter((f) => f.endsWith(".sql")).length,
);
export { db };
