import { slice3 } from "../tests/website/slice3.mjs";
import { database } from "../src/lib/neon/database.ts";
import { verify } from "../tests/website/verify.mjs";
const prefix = "ir-smoke-" + crypto.randomUUID();
const rollback = new Error("Synthetic transaction finished");
async function test() {
  const db = database();
  try {
    try {
      await db.begin(async (tx) => {
        const [meta] =
          await tx`select count(*)::int as n from auth.preview_history`;
        if (meta.n !== 38) throw Error();
        await verify((sql, params) => tx.unsafe(sql, params), prefix);
        await slice3(tx, prefix);
        throw rollback;
      });
    } catch (e) {
      if (e !== rollback) throw e;
    }
    const [check] =
      await db`select auth.uid() is null and current_user<>'authenticated' and not exists(select 1 from auth.preview_invites where company=${prefix}) and not exists(select 1 from private.website_requests where submission->>'business'=${prefix}) as cleared`;
    if (!check.cleared) throw Error();
    console.log("Rollback and pooled role reset verified");
  } finally {
    await db.end();
  }
}
test().catch((e) => {
  console.error(
    "Smoke failed",
    e.code === "ERR_ASSERTION"
      ? "assertion"
      : /^[A-Z0-9]{5}$/.test(e.code)
        ? e.code
        : "configuration or transaction",
  );
  process.exitCode = 1;
});
