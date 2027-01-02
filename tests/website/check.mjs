import { db } from "./database.mjs";
import { verify } from "./verify.mjs";
try {
  await db.transaction((tx) =>
    verify(
      async (s, p) => (await tx.query(s, p)).rows,
      "ir-smoke-" + crypto.randomUUID(),
    ),
  );
} finally {
  await db.close();
}
