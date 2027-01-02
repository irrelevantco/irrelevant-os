import assert from "node:assert/strict";
import {
  defaultNavigation,
  navigationSchema,
} from "../../src/lib/workspace/blueprint.ts";
import { asUser } from "../../src/lib/neon/database.ts";

export async function slice3(tx, prefix) {
  const [{ org, owner }] =
    await tx`select organization_id as org,auth.uid() as owner from public.organization_members where user_id=auth.uid()`;
  await tx.unsafe("reset role");
  await asUser(tx, owner, crypto.randomUUID(), async () => {
    const nav = defaultNavigation(["growth"], "agency");
    delete nav.generated;
    await tx`insert into public.workspace_blueprints(organization_id,preset,goals,team_size,navigation) values(${org},'agency','{growth}','solo',${JSON.stringify(nav)}::text::jsonb)`;
    await tx`with seeded as (
 insert into public.businesses(organization_id,name,industry,location)
 select ${org},${prefix}::text||'-'||n,'Synthetic','Test town' from generate_series(1,1407) n returning id)
 insert into public.leads(organization_id,business_id,status) select ${org},id,case when row_number() over()<=100 then 'Researching'::public.pipeline_status else 'Discovered' end from seeded`;
    const counts = () =>
      tx`select count(*)::int as leads,count(d.id)::int as drafts,count(distinct l.status)::int as stages from public.leads l left join public.outreach_drafts d on d.lead_id=l.id where l.organization_id=${org}`;
    const [before] = await counts();
    assert.equal(before.leads, 1407);
    assert.equal(before.drafts, 1407);
    const [legacy] =
      await tx`select navigation from public.workspace_blueprints where organization_id=${org}`;
    assert.deepEqual(legacy.navigation, nav);
    const page = (offset) =>
      tx`select l.id from public.leads l join public.businesses b on l.business_id=b.id where l.status='Discovered' and b.name ilike ${prefix + "-%"} order by l.id limit 25 offset ${offset}`;
    assert.equal(
      new Set([...(await page(0)), ...(await page(25))].map((r) => r.id)).size,
      50,
    );
    await assert.rejects(
      tx.savepoint(async (sp) => {
        // Direct authenticated edits are denied. Isolate the trigger check in this savepoint.
        await sp.unsafe("reset role");
        await sp`update public.outreach_drafts set email_draft='[unfinished]' where id=(select id from public.outreach_drafts where organization_id=${org} limit 1)`;
      }),
      /Replace all placeholders/,
    );
    const generated = defaultNavigation(["growth"], "agency");
    generated.generated = 2;
    generated.items.reverse();
    const tool = generated.items.find((i) => i.id === "leads");
    tool.label = "Prospects";
    tool.visible = false;
    const edited = navigationSchema.parse(generated);
    const save = () =>
      tx`update public.workspace_blueprints set navigation=${JSON.stringify(edited)}::text::jsonb, revision=2 where organization_id=${org} and revision=1 returning revision`;
    assert.equal((await save()).length, 1);
    assert.equal((await save()).length, 0);
    const [stored] =
      await tx`select navigation from public.workspace_blueprints where organization_id=${org}`;
    assert.deepEqual(stored.navigation, edited);
    const [employee] =
      await tx`insert into public.company_employees(organization_id,name) values(${org},${prefix}) returning id`;
    await tx`insert into public.company_shifts(organization_id,employee_id,starts_at,ends_at) values(${org},${employee.id},now(),now()+interval '1 hour')`;
    assert.equal(
      (
        await tx`select id from public.company_shifts where employee_id=${employee.id}`
      ).length,
      1,
    );
    const [after] = await counts();
    assert.deepEqual(after, before);
    console.log(
      "Slice 3 before and after",
      before,
      after,
      "two pages, draft guard, legacy and edited blueprint, stale revision, shift passed",
    );
  });
}
