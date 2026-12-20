import { database } from "../src/lib/neon/database";
import { invite, provisionInput } from "../src/lib/neon/invite";
async function main() {
  const input = provisionInput.parse({
    email: process.env.PORTAL_INVITE_EMAIL,
    company: process.env.PORTAL_COMPANY,
    plan: process.env.PORTAL_PLAN,
    captureId: process.env.PORTAL_CAPTURE_ID,
  });
  if (
    process.argv[2] !== "--invite" ||
    input.email !== process.env.WEBSITE_TEST_RECIPIENT?.toLowerCase()
  )
    throw Error();
  const db = database();
  try {
    await db.begin(async (tx) =>
      invite((sql, params) => tx.unsafe(sql, params), input),
    );
    console.log(
      "Invitation approved. Use the preview login to request the managed magic link.",
    );
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error(
    "Invitation not created. Check the staging account, capture and approved test inbox.",
  );
  process.exitCode = 1;
});
