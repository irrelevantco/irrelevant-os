import { readFileSync } from "node:fs";
import { database, asUser } from "../src/lib/neon/database";
import { playbookReview } from "../src/lib/imports/playbook";

// WEBSITE_STAGE=preview node --import tsx scripts/playbook-review.ts /private/export.json
async function review() {
  const data = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const db = database();
  try {
    const report = await db.begin("read only", async (tx) => {
      const owners =
        await tx`select p.user_id,p.organization_id from private.portal_plans p
        join public.organizations o on o.id=p.organization_id
        join public.organization_members m on m.organization_id=o.id and m.user_id=p.user_id
        where p.plan='operator' and p.capture_id is null and m.role='owner' and (p.expires_at is null or p.expires_at>now())
        and lower(o.name) in ('irrelevant co.', 'irrelevant co. (founder acct)', 'irrelevant co')`;
      if (owners.length !== 1) throw Error("Ambiguous target");
      const [owner] = owners;
      return asUser(tx, owner.user_id, crypto.randomUUID(), async () =>
        playbookReview(
          data,
          await tx<
            {
              name: string;
              location: string;
              email: string | null;
              phone: string | null;
            }[]
          >`select name,location,email,phone from public.businesses where organization_id=${owner.organization_id}`,
        ),
      );
    });
    console.log(report);
  } finally {
    await db.end();
  }
}
review().catch(() => {
  console.error(
    "Unable to verify isolated preview owner or export. No changes made.",
  );
  process.exitCode = 1;
});
